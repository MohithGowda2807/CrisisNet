import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
import os
from dotenv import load_dotenv

load_dotenv()

SMTP_SERVER = os.environ.get("SMTP_SERVER", "smtp.gmail.com")
SMTP_PORT = int(os.environ.get("SMTP_PORT", 587))
SMTP_USERNAME = os.environ.get("SMTP_USERNAME")
SMTP_PASSWORD = os.environ.get("SMTP_PASSWORD")
SENDER_EMAIL = os.environ.get("SENDER_EMAIL", SMTP_USERNAME)

def send_email(to_email: str, subject: str, html_content: str):
    """
    Sends an email using SMTP.
    If credentials are not provided in .env, it prints the email to the console instead.
    """
    if not SMTP_USERNAME or not SMTP_PASSWORD:
        print(f"--- EMAIL MOCKED (No SMTP Credentials) ---")
        print(f"To: {to_email}")
        print(f"Subject: {subject}")
        print(f"Content: {html_content}")
        print(f"------------------------------------------")
        return True

    try:
        msg = MIMEMultipart("alternative")
        msg["Subject"] = subject
        msg["From"] = f"CrisisNet <{SENDER_EMAIL}>"
        msg["To"] = to_email

        part = MIMEText(html_content, "html")
        msg.attach(part)

        server = smtplib.SMTP(SMTP_SERVER, SMTP_PORT)
        server.starttls()
        server.login(SMTP_USERNAME, SMTP_PASSWORD)
        server.sendmail(SENDER_EMAIL, to_email, msg.as_string())
        server.quit()
        return True
    except Exception as e:
        print(f"Failed to send email: {e}")
        return False

def send_sos_confirmation(user_email: str, user_name: str):
    subject = "CrisisNet - SOS Request Received"
    html = f"""
    <html>
      <body>
        <h2>SOS Request Received</h2>
        <p>Dear {user_name},</p>
        <p>Your emergency request has been received by the command center. Our NDRF teams are currently reviewing the situation.</p>
        <p>Stay safe, we will notify you the moment a rescue team is dispatched.</p>
        <br>
        <p><strong>CrisisNet Command Center</strong></p>
      </body>
    </html>
    """
    send_email(user_email, subject, html)

def send_dispatch_notification(user_email: str, user_name: str, eta_minutes: int = 15):
    subject = "CrisisNet - Rescue Team Dispatched!"
    html = f"""
    <html>
      <body>
        <h2 style="color: #d97706;">Rescue Team Dispatched</h2>
        <p>Dear {user_name},</p>
        <p>A specialized rescue team has been dispatched to your exact location using our optimized routing network to avoid blocked roads.</p>
        <p><strong>Estimated Time of Arrival: {eta_minutes} minutes.</strong></p>
        <p>Please stay visible if possible and wait for the team.</p>
        <br>
        <p><strong>CrisisNet Command Center</strong></p>
      </body>
    </html>
    """
    send_email(user_email, subject, html)
