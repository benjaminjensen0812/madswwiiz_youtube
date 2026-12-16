"""Set a password on an existing Supabase Auth user without saving secrets."""
import getpass
import json
import re
import subprocess
import uuid

project = input("Supabase-projektets reference (fra Project Settings): ").strip()
if not re.fullmatch(r"[a-z0-9]{20}", project):
    raise SystemExit("Ugyldig projektreference.")
user_id = uuid.UUID(input("Brugerens UID fra Authentication → Users: ").strip())
key = getpass.getpass("Supabase Secret key (sb_secret_…): ").strip()
if not re.fullmatch(r"sb_secret_[A-Za-z0-9_-]+", key):
    raise SystemExit("Brug en Supabase Secret key.")
password = getpass.getpass("Ny adgangskode: ")
if len(password) < 12 or password != getpass.getpass("Gentag adgangskoden: "):
    raise SystemExit("Adgangskoderne skal matche og have mindst 12 tegn.")

# Read secrets through curl's stdin so they never appear in command arguments.
url = f"https://{project}.supabase.co/auth/v1/admin/users/{user_id}"
body = json.dumps({"password": password})
config = "\n".join(
    f"{option} = {json.dumps(value)}"
    for option, value in [
        ("url", url),
        ("header", "apikey: " + key),
        ("header", "Content-Type: application/json"),
        ("data", body),
    ]
)
result = subprocess.run(
    ["/usr/bin/curl", "--disable", "--config", "-", "--request", "PUT",
     "--proto", "=https", "--max-time", "15", "--silent",
     "--output", "/dev/null", "--write-out", "%{http_code}\n%header{sb-error-code}"],
    input=config + "\n", text=True, capture_output=True,
)
if result.returncode:
    raise SystemExit(f"Kunne ikke nå Supabase (curl-fejl {result.returncode}).")
status, _, detail = result.stdout.partition("\n")
if not status.startswith("2"):
    detail = detail.strip()
    suffix = f", {detail}" if re.fullmatch(r"[a-zA-Z0-9_]{1,80}", detail) else ""
    raise SystemExit(f"Supabase afviste ændringen (HTTP {status}{suffix}).")
print("Adgangskoden er gemt. Prøv at logge ind på Creator Studio.")
