import base64
import hashlib
import hmac
import json
import os
import time
from functools import wraps

from flask import jsonify, redirect, request, make_response

COOKIE_NAME = "coffee_auth"
COOKIE_MAX_AGE = 8 * 60 * 60


def auth_config_ready():
    return all(os.environ.get(key) for key in ("AUTH_USERNAME", "AUTH_PASSWORD", "AUTH_SESSION_SECRET"))


def _b64url_encode(value):
    return base64.urlsafe_b64encode(value).decode("ascii").rstrip("=")


def _b64url_decode(value):
    return base64.urlsafe_b64decode(value + "=" * (-len(value) % 4))


def _make_token(username):
    payload = _b64url_encode(json.dumps({"u": username, "exp": int(time.time()) + COOKIE_MAX_AGE}, separators=(",", ":")).encode())
    signature = hmac.new(os.environ["AUTH_SESSION_SECRET"].encode(), payload.encode(), hashlib.sha256).hexdigest()
    return payload + "." + signature


def current_user():
    if not auth_config_ready():
        return None
    token = request.cookies.get(COOKIE_NAME, "")
    if token.count(".") != 1:
        return None
    payload, signature = token.split(".", 1)
    expected = hmac.new(os.environ["AUTH_SESSION_SECRET"].encode(), payload.encode(), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected, signature):
        return None
    try:
        data = json.loads(_b64url_decode(payload))
        username = data["u"]
        if not isinstance(username, str) or int(data["exp"]) < int(time.time()):
            return None
        if not hmac.compare_digest(os.environ["AUTH_USERNAME"], username):
            return None
        return username
    except (ValueError, TypeError, KeyError, json.JSONDecodeError):
        return None


def issue_auth_cookie(response, username):
    response.set_cookie(
        COOKIE_NAME, _make_token(username), max_age=COOKIE_MAX_AGE,
        httponly=True, secure=request.is_secure, samesite="Lax", path="/"
    )
    return response


def clear_auth_cookie(response):
    response.delete_cookie(COOKIE_NAME, path="/", httponly=True, secure=request.is_secure, samesite="Lax")
    return response
