from unittest.mock import patch

from django.core.cache import cache
from django.test import TestCase
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APIClient

from .models import User, UserSession, WebsiteOTP


class UserLoginTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.mobile = '9876543210'
        self.browser = 'a' * 64
        self.other_browser = 'b' * 64
        cache.clear()

    def issue(self, **fields):
        payload = {'mobile': self.mobile, 'browser_key': self.browser, **fields}
        return self.client.post(reverse('website-otp'), payload, format='json')

    def verify(self, challenge, **fields):
        payload = {
            'mobile': self.mobile, 'browser_key': self.browser,
            'challenge_id': challenge['challenge_id'], 'otp': challenge['otp'], **fields,
        }
        return self.client.post(reverse('login'), payload, format='json')

    def test_new_and_returning_user_sign_in_from_remembered_browser(self):
        with patch('authentication.services.secrets.randbelow', return_value=31):
            issued = self.issue()
        self.assertEqual(issued.status_code, 200)
        self.assertIn('no-store', issued['Cache-Control'])
        self.assertEqual(issued.data['otp'], '000031')
        self.assertNotIn('token', issued.data)
        self.assertFalse(User.objects.exists())

        first = self.verify(issued.data)
        self.assertEqual(first.status_code, 200)
        self.assertEqual(first.data['user']['mobile'], self.mobile)
        self.assertIn('token', first.data)
        self.assertIn('refresh', first.data)
        self.assertNotIn('login_browser_id', first.data['user'])
        self.assertEqual(self.verify(issued.data).status_code, 400)
        self.assertEqual(UserSession.objects.count(), 1)
        returning = self.verify(self.issue().data)
        self.assertEqual(returning.status_code, 200)
        self.assertEqual(first.data['user']['id'], returning.data['user']['id'])

    def test_only_latest_unexpired_code_is_accepted(self):
        old = self.issue().data
        current = self.issue().data
        self.assertEqual(self.verify(old).status_code, 400)
        self.assertEqual(self.verify(current, mobile='1234567890').status_code, 400)
        self.assertEqual(self.verify(current, browser_key=self.other_browser).status_code, 400)
        WebsiteOTP.objects.update(expires_at=timezone.now())
        self.assertEqual(self.verify(current).status_code, 400)
        self.assertFalse(UserSession.objects.exists())

    def test_five_incorrect_codes_require_a_fresh_challenge(self):
        current = self.issue().data
        wrong = '000000' if current['otp'] != '000000' else '111111'
        for _ in range(5):
            self.assertEqual(self.verify(current, otp=wrong).status_code, 400)
        self.assertEqual(self.verify(current).status_code, 400)
        self.assertEqual(self.verify(self.issue().data).status_code, 200)

    def test_competing_registration_cannot_claim_an_existing_account(self):
        pending = self.issue(browser_key=self.other_browser).data
        self.assertEqual(self.verify(self.issue().data).status_code, 200)
        self.assertEqual(self.verify(pending, browser_key=self.other_browser).status_code, 403)
        denied = self.issue(browser_key=self.other_browser)
        self.assertEqual(denied.status_code, 403)
        self.assertNotIn('otp', denied.data)
        self.assertEqual(UserSession.objects.count(), 1)

    def test_legacy_user_requires_browser_approval_and_can_switch_browsers(self):
        user = User.objects.create_user(mobile=self.mobile)
        for browser in (self.browser, self.other_browser):
            denied = self.issue(browser_key=browser)
            self.assertEqual(denied.status_code, 403)
            self.assertNotIn('otp', denied.data)
            user.login_browser_id = denied.data['browser_id']
            user.save(update_fields=['login_browser_id'])
            issued = self.issue(browser_key=browser)
            self.assertEqual(self.verify(issued.data, browser_key=browser).status_code, 200)
        self.assertEqual(self.issue().status_code, 403)

    def test_inactive_account_cannot_finish_a_pending_login(self):
        self.verify(self.issue().data)
        pending = self.issue().data
        User.objects.update(is_active=False)
        self.assertEqual(self.verify(pending).status_code, 403)
        self.assertEqual(self.issue().status_code, 403)
        self.assertEqual(UserSession.objects.count(), 1)

    def test_mobile_number_must_have_ten_digits(self):
        self.assertEqual(self.issue(mobile='123').status_code, 400)

    def test_number_alone_cannot_log_in(self):
        self.assertEqual(self.client.post(reverse('login'), {'mobile': self.mobile}).status_code, 400)
        self.assertFalse(User.objects.exists())
