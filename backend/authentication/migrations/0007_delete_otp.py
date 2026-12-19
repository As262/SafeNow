from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [
        ('authentication', '0006_user_points_user_total_earnings_and_more'),
    ]

    operations = [
        migrations.DeleteModel(
            name='OTP',
        ),
    ]
