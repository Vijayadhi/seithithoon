# GCP Cloud Run antivirus

The scanner accepts files only through an authenticated HTTPS endpoint, keeps
them in memory for the duration of a scan, and sends them to ClamAV over the
container's loopback interface. It does not retain uploaded documents.

## Deploy from Cloud Shell

Set the project and clone or update the repository, then generate a secret:

```sh
gcloud config set project seithithoon-security-518219
gcloud config set run/region us-west1
git clone https://github.com/Vijayadhi/seithithoon.git
cd seithithoon
SCAN_SECRET="$(openssl rand -hex 32)"
```

Newer GCP projects do not automatically give broad permissions to their
default service account. Grant it the purpose-built Cloud Run Builder role
before the first source deployment:

```sh
PROJECT_NUMBER="$(gcloud projects describe seithithoon-security-518219 --format='value(projectNumber)')"
BUILD_SERVICE_ACCOUNT="${PROJECT_NUMBER}-compute@developer.gserviceaccount.com"
gcloud projects add-iam-policy-binding seithithoon-security-518219 \
  --member="serviceAccount:${BUILD_SERVICE_ACCOUNT}" \
  --role="roles/run.builder"
```

This role provides the source-object, build-log and Artifact Registry
permissions required for a Cloud Run source build without granting the service
account project Editor or Owner access.

Deploy from the dedicated scanner directory. The service scales to zero and is
limited to one instance to constrain cost. Render authenticates inside the
application protocol, so Cloud Run must accept the HTTPS request before that
authentication is evaluated.

```sh
gcloud run deploy seithithoon-antivirus \
  --source services/antivirus \
  --region us-west1 \
  --allow-unauthenticated \
  --execution-environment gen2 \
  --cpu 1 \
  --memory 4Gi \
  --concurrency 1 \
  --min 0 \
  --max 1 \
  --timeout 120 \
  --set-env-vars "SCAN_SHARED_SECRET=${SCAN_SECRET},MAX_SCAN_BYTES=10485760"
```

Record the URL and copy the secret without printing it into chat:

```sh
gcloud run services describe seithithoon-antivirus \
  --region us-west1 \
  --format='value(status.url)'
printf '%s' "$SCAN_SECRET" | xclip -selection clipboard 2>/dev/null || true
```

In the Render service environment set `MALWARE_SCANNER_URL` to that URL and
`MALWARE_SCANNER_SECRET` to the value stored in `SCAN_SECRET`, then redeploy.
The URL is not a secret; the shared secret is. If the Cloud Shell session is
closed before saving it in Render, generate a new secret and redeploy.

## Verify

The unauthenticated health endpoint should return `{"status":"ok"}`:

```sh
curl "$(gcloud run services describe seithithoon-antivirus --region us-west1 --format='value(status.url)')/health"
```

Requests to `/scan` without a fresh valid HMAC signature are rejected. The main
application fails closed when the service is unavailable or returns an error.
