import json
import os
import re
import smtplib
import ssl
import urllib.error
import urllib.request
from email.message import EmailMessage
from urllib.parse import urlsplit

RECIPIENT = "ifunanyaigwe@gmail.com"
FIELDS = {"name": 100, "email": 200, "organisation": 140, "service": 80,
          "other_enquiry": 240, "referral": 100, "event": 180, "message": 1800}


def make_enquiry(data, sender):
    if not isinstance(data, dict):
        raise ValueError("Expected form fields")
    fields = {}
    for key, limit in FIELDS.items():
        value = data.get(key, "")
        if not isinstance(value, str) or len(value) > limit:
            raise ValueError("Invalid field")
        fields[key] = value.strip()
    required = ["name", "email", "service", "message"]
    if fields["service"] == "Other enquiry":
        required.append("other_enquiry")
    if not all(fields[key] for key in required):
        raise ValueError("Missing details")
    if not re.fullmatch(r"[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+", fields["email"]):
        raise ValueError("Invalid reply address")
    if any(c in fields[key] for c in "\r\n" for key in ("name", "service")):
        raise ValueError("Invalid heading")

    email = EmailMessage()
    email["From"] = sender
    email["To"] = os.getenv("IFY_MAIL_TO", RECIPIENT)
    email["Reply-To"] = fields["email"]
    email["Subject"] = f'{fields["service"]} | {fields["name"]}'
    body = [fields["message"], "", f'Enquiry: {fields["service"]}']
    if fields["service"] == "Other enquiry":
        body.append(f'Details: {fields["other_enquiry"]}')
    for key, label in (("event", "Date and location"), ("organisation", "Organisation"),
                       ("referral", "Heard about Ify via"), ("name", "Name"), ("email", "Email")):
        if fields[key]:
            body.append(f'{label}: {fields[key]}')
    email.set_content("\n".join(body))
    return email


def allowed_origin(origin, host):
    """Same-origin requests, plus the sites listed in IFY_ALLOWED_ORIGINS
    (needed when the static site forwards /api/enquiries to this service)."""
    try:
        netloc = urlsplit(origin).netloc
    except ValueError:
        return False
    allowed = {o.strip().rstrip("/") for o in os.getenv("IFY_ALLOWED_ORIGINS", "").split(",") if o.strip()}
    return netloc == host or origin.rstrip("/") in allowed


def send_with_resend(msg, api_key):
    payload = {"from": msg["From"], "to": [msg["To"]], "reply_to": msg["Reply-To"],
               "subject": msg["Subject"], "text": msg.get_content()}
    request = urllib.request.Request(
        "https://api.resend.com/emails", data=json.dumps(payload).encode(), method="POST",
        headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json",
                 "User-Agent": "ify-enquiries/1.0"})
    with urllib.request.urlopen(request, timeout=12) as response:
        if not 200 <= response.status < 300:
            raise OSError(f"Resend returned {response.status}")


def send_with_smtp(msg, host):
    with smtplib.SMTP_SSL(host, int(os.getenv("IFY_SMTP_PORT", "465")),
                          context=ssl.create_default_context(), timeout=12) as smtp:
        if os.getenv("IFY_SMTP_USER"):
            smtp.login(os.environ["IFY_SMTP_USER"], os.environ["IFY_SMTP_PASSWORD"])
        smtp.send_message(msg)


def application(environ, start_response):
    def reply(status, success=False):
        body = json.dumps({"success": success}).encode()
        start_response(status, [("Content-Type", "application/json"),
                                ("Content-Length", str(len(body))), ("Cache-Control", "no-store")])
        return [body]

    path = environ.get("PATH_INFO")
    if path == "/healthz":
        return reply("200 OK", True)
    if path != "/api/enquiries":
        return reply("404 Not Found")
    if environ.get("REQUEST_METHOD") != "POST":
        # The page sends a GET here to wake a sleeping instance before the visitor submits.
        return reply("405 Method Not Allowed")
    origin = environ.get("HTTP_ORIGIN")
    if origin and not allowed_origin(origin, environ.get("HTTP_HOST")):
        return reply("403 Forbidden")
    if environ.get("CONTENT_TYPE", "").partition(";")[0].lower().strip() != "application/json":
        return reply("415 Unsupported Media Type")
    try:
        length = int(environ.get("CONTENT_LENGTH") or "0")
        if not 0 < length <= 24576:
            return reply("413 Payload Too Large")
        fields = json.loads(environ["wsgi.input"].read(length))
        msg = make_enquiry(fields, os.getenv("IFY_MAIL_FROM", RECIPIENT))
    except (ValueError, UnicodeError):
        return reply("400 Bad Request")

    api_key = os.getenv("RESEND_API_KEY")
    smtp_host = os.getenv("IFY_SMTP_HOST")
    try:
        if api_key:
            send_with_resend(msg, api_key)
        elif smtp_host:
            send_with_smtp(msg, smtp_host)
        else:
            return reply("503 Service Unavailable")
    except (OSError, urllib.error.URLError, smtplib.SMTPException, KeyError, ValueError):
        return reply("502 Bad Gateway")
    return reply("200 OK", True)
