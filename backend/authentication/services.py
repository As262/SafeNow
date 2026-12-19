import hashlib
import secrets
import uuid
from datetime import timedelta

from django.db.models import F
from django.utils import timezone
from django.utils.crypto import salted_hmac

from .models import WebsiteOTP


def login_browser_id(mobile, browser_key):
    return hashlib.sha256(f'{mobile}:{browser_key}'.encode()).hexdigest()


def code_digest(challenge_id, code):
    return salted_hmac('website-otp', f'{challenge_id}:{code}', algorithm='sha256').hexdigest()


def issue_website_otp(mobile, browser_id):
    now = timezone.now()
    WebsiteOTP.objects.filter(expires_at__lte=now).delete()
    challenge_id = uuid.uuid4()
    code = f'{secrets.randbelow(1_000_000):06d}'
    lifetime = timedelta(minutes=5)
    WebsiteOTP.objects.update_or_create(
        browser_id=browser_id,
        defaults={
            'mobile': mobile,
            'challenge_id': challenge_id,
            'code_digest': code_digest(challenge_id, code),
            'expires_at': now + lifetime,
            'attempts_left': 5,
        },
    )
    return {'challenge_id': challenge_id, 'otp': code, 'expires_in': int(lifetime.total_seconds())}


def consume_website_otp(mobile, browser_id, challenge_id, code):
    active = WebsiteOTP.objects.filter(
        mobile=mobile, browser_id=browser_id, challenge_id=challenge_id,
        expires_at__gt=timezone.now(), attempts_left__gt=0,
    )
    digest = code_digest(challenge_id, code)
    if active.filter(code_digest=digest).update(attempts_left=0):
        return True
    active.exclude(code_digest=digest).update(attempts_left=F('attempts_left') - 1)
    return False
