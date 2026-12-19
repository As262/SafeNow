# SafeNow Django Backend

Django REST API backend for the SafeNow emergency response platform.

## Features

- **Website OTP login** — Sign in with a 10-digit mobile number and a code shown in the remembered browser.
- **JWT Token Auth** - Secure API access with JSON Web Tokens
- **Session Management** - Track and manage user login sessions
- **SOS Request System** - Submit, view, accept/reject emergency requests
- **Real-time WebSocket** - Live SOS notifications via Django Channels
- **Analytics API** - Aggregated data for admin dashboard
- **Admin Panel** - Django admin for managing users and requests

## Tech Stack

- Django 6.0
- Django REST Framework
- Django Channels (WebSocket)
- Daphne (ASGI server)
- Simple JWT (authentication)
- SQLite (dev) / PostgreSQL (prod)

## Setup

### 1. Create Virtual Environment

```bash
python -m venv backend_env
# Windows
backend_env\Scripts\activate
# Linux/Mac
source backend_env/bin/activate
```

### 2. Install Dependencies

```bash
cd safenow_backend
pip install -r requirements.txt
```

### 3. Configure Environment Variables

Copy `.env.example` to `.env` and fill in any optional API keys:

```bash
cp .env.example .env
```

| Variable | Description |
|----------|-------------|
### 4. Run Migrations

```bash
python manage.py migrate
```

### 5. Start Server

```bash
# With WebSocket support (recommended)
daphne -b 127.0.0.1 -p 8000 safenow_backend.asgi:application

# OR standard Django dev server (no WebSocket)
python manage.py runserver 8000
```

## API Endpoints

### Authentication

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| POST | `/api/auth/website-otp/` | Submit `mobile` and `browser_key` to get a six-digit code, challenge ID and lifetime | No |
| POST | `/api/auth/login/` | Submit the same mobile and browser key with `challenge_id` and `otp` to start a session | No |
| GET | `/api/auth/profile/` | Get user profile | Yes |
| PATCH | `/api/auth/profile/update/` | Update name/email | Yes |
| POST | `/api/auth/logout/` | Logout and invalidate session | Yes |
| GET | `/api/auth/sessions/` | List active sessions | Yes |

The first successful sign-in for a new number enrolls that browser. Each code lasts five minutes, allows five attempts, and is replaced when that browser requests a new one. The number is a user-supplied identifier. The code verifies access to the enrolled browser.

Existing accounts and users who lose their browser data can request browser approval. After confirming the owner's identity, open their user record in Django admin and paste the **Browser ID** from their login page into **Login browser id**. Saving replaces the previously enrolled browser for future sign-ins. The user can then select **Show my code** again.

### SOS Requests

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| POST | `/api/sos/request/` | Submit SOS request | Yes |
| GET | `/api/sos/user-requests/` | Get user's request history | Yes |
| GET | `/api/sos/all-requests/` | Get all requests (admin) | Admin |
| PATCH | `/api/sos/request/<id>/status/` | Update request status (admin) | Admin |

### Analytics

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/api/analytics/` | Get analytics data | Admin |

### WebSocket

| URL | Description |
|-----|-------------|
| `ws://localhost:8000/ws/sos/?role=admin&mobile=<mobile>` | Admin - receive all SOS notifications |
| `ws://localhost:8000/ws/sos/?role=user&mobile=<mobile>` | User - receive status updates for own requests |

## Django Admin

Access at `http://localhost:8000/admin/` using the admin credentials created by `seed_data`.
