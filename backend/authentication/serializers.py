from rest_framework import serializers
from .models import User, UserSession, ServiceProvider, EmergencyContact, PointsTransaction


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = [
            'id', 'mobile', 'name', 'email', 'role', 'created_at',
            'is_helper', 'helper_available', 'helper_skills', 'helper_radius_km',
            'points', 'total_earnings', 'total_requests_completed'
        ]
        read_only_fields = ['id', 'created_at', 'points', 'total_earnings', 'total_requests_completed']


class ServiceProviderSerializer(serializers.ModelSerializer):
    class Meta:
        model = ServiceProvider
        fields = ['id', 'service_id', 'name', 'email', 'role', 'phone', 'address', 'created_at']
        read_only_fields = ['id', 'created_at']


class UserLoginSerializer(serializers.Serializer):
    mobile = serializers.CharField(max_length=15)
    browser_key = serializers.RegexField(r'\A[0-9a-f]{64}\Z', max_length=64, write_only=True)

    def validate_mobile(self, value):
        cleaned = ''.join(filter(str.isdigit, value))
        if len(cleaned) != 10:
            raise serializers.ValidationError("Mobile number must be 10 digits.")
        return cleaned


class VerifyOTPSerializer(UserLoginSerializer):
    challenge_id = serializers.UUIDField()
    otp = serializers.RegexField(r'\A[0-9]{6}\Z', max_length=6, write_only=True)


class UserSessionSerializer(serializers.ModelSerializer):
    class Meta:
        model = UserSession
        fields = ['id', 'device_info', 'ip_address', 'is_active', 'created_at', 'last_activity']
        read_only_fields = ['id', 'created_at', 'last_activity']


class UserProfileUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['name', 'email']


class EmergencyContactSerializer(serializers.ModelSerializer):
    class Meta:
        model = EmergencyContact
        fields = ['id', 'name', 'relationship', 'phone_number', 'created_at']
        read_only_fields = ['id', 'created_at']


class ServiceLoginSerializer(serializers.Serializer):
    service_id = serializers.CharField(max_length=20)
    password = serializers.CharField(max_length=128, write_only=True)

    def validate_service_id(self, value):
        value = value.strip()
        # Validate format: 7-digit pin code starting with 100/200/300/400/500
        import re
        if not re.match(r'^(100|200|300|400|500)\d{4}$', value):
            raise serializers.ValidationError(
                "Invalid Service ID format. Must be a 7-digit pin (e.g., 1004782)"
            )
        return value


class PointsTransactionSerializer(serializers.ModelSerializer):
    user_name = serializers.CharField(source='user.name', read_only=True)
    user_mobile = serializers.CharField(source='user.mobile', read_only=True)
    
    class Meta:
        model = PointsTransaction
        fields = [
            'id', 'user', 'user_name', 'user_mobile', 'transaction_type', 
            'amount', 'balance_after', 'description', 'sos_request', 'created_at'
        ]
        read_only_fields = ['id', 'created_at', 'user', 'balance_after']
