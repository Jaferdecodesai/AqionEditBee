"""Google Drive upload into the "Aqion VideoBee AI" folder. Falls back to local mock storage when no credentials."""
import os, json
from pathlib import Path

SCOPES = ["https://www.googleapis.com/auth/drive.file"]

def _creds():
    sa = os.getenv("GOOGLE_APPLICATION_CREDENTIALS")
    if sa and Path(sa).exists():
        from google.oauth2 import service_account
        return service_account.Credentials.from_service_account_file(sa, scopes=SCOPES)
    tok = os.getenv("GOOGLE_OAUTH_TOKEN")
    if tok and Path(tok).exists():
        from google.oauth2.credentials import Credentials
        from google.auth.transport.requests import Request
        c = Credentials.from_authorized_user_file(tok, SCOPES)
        if c.expired and c.refresh_token:
            c.refresh(Request()); Path(tok).write_text(c.to_json())
        return c
    return None

def mode():
    return "drive" if _creds() else "mock"

_folder_cache = {}
def _folder(svc):
    fid = os.getenv("GOOGLE_DRIVE_FOLDER_ID")
    if fid: return fid
    name = os.getenv("GOOGLE_DRIVE_FOLDER_NAME", "Aqion VideoBee AI")
    if name in _folder_cache: return _folder_cache[name]
    q = f"name='{name}' and mimeType='application/vnd.google-apps.folder' and trashed=false"
    r = svc.files().list(q=q, fields="files(id)", spaces="drive").execute().get("files", [])
    fid = r[0]["id"] if r else svc.files().create(body={"name": name, "mimeType": "application/vnd.google-apps.folder"}, fields="id").execute()["id"]
    _folder_cache[name] = fid
    return fid

def upload(path: Path, name: str, mime: str):
    c = _creds()
    if not c:
        return {"mode": "mock", "drive_file_id": None, "note": "No Drive credentials set; kept locally"}
    from googleapiclient.discovery import build
    from googleapiclient.http import MediaFileUpload
    svc = build("drive", "v3", credentials=c, cache_discovery=False)
    meta = {"name": name, "parents": [_folder(svc)]}
    f = svc.files().create(body=meta, media_body=MediaFileUpload(str(path), mimetype=mime, resumable=True), fields="id,webViewLink").execute()
    return {"mode": "drive", "drive_file_id": f["id"], "link": f.get("webViewLink")}

if __name__ == "__main__":  # one-time OAuth login: python drive.py
    from google_auth_oauthlib.flow import InstalledAppFlow
    flow = InstalledAppFlow.from_client_secrets_file(os.environ["GOOGLE_OAUTH_CLIENT_SECRETS"], SCOPES)
    c = flow.run_local_server(port=0)
    Path(os.getenv("GOOGLE_OAUTH_TOKEN", "./storage/drive-token.json")).write_text(c.to_json())
    print("Saved token")
