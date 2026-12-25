# Server Setup

Runs n8n, SurrealDB, ntfy, and Caddy (automatic HTTPS) on one small server.

- **Public:** the three webhook addresses used by the website and Twilio, and ntfy, which requires a login.
- **Private:** the n8n editor, which you open through SSH, and the database.

## Before you start

- `syracusehydrovac.com` is registered to you.
- An Ubuntu 24.04 server with 2 CPUs and 4 GB of memory, with ports 22, 80, and 443 open.
- DNS **A records** for `n8n` and `ntfy` pointing at the server's IP. In Cloudflare, set both to **DNS only** (gray cloud).
- SMTP login details from an email provider that has verified your domain.

Replace `SERVER_IP` below with your server's address.

## Steps

1. **Copy these files to the server.** Run on your computer, from the project folder:
   ```bash
   scp -r automation root@SERVER_IP:/opt/hydrovac
   ```
2. **Install Docker.** Connect with `ssh root@SERVER_IP`, then follow [Docker's Ubuntu instructions](https://docs.docker.com/engine/install/ubuntu/).
3. **Fill in the settings and run setup,** on the server:
   ```bash
   cd /opt/hydrovac/server
   cp .env.example .env
   nano .env
   ./setup.sh
   ```
4. **Open n8n.** On your computer, run this and leave it open:
   ```bash
   ssh -N -L 5679:127.0.0.1:5678 root@SERVER_IP
   ```
   Go to <http://127.0.0.1:5679> and create your owner account. Use a new password and turn on two-factor login.
5. **Add two credentials in n8n.** The database and ntfy ones are already attached.
   - **SMTP:** open the *Fast Dispatch Lead Router* workflow, then the *Email: Operator Lead Details* node, and create a credential with your email provider's details.
   - **Basic Auth:** open *12-Month Data Retention* and add a Twilio API key (SID as user, secret as password) to both Twilio nodes. Read the warning in [../README.md](../README.md#12-month-data-retention) first: this workflow permanently deletes old calls across the whole Twilio account.
6. **Publish the workflows.** Run *12-Month Data Retention* once by hand and check that every node succeeds, then publish all three.
7. **Set up alerts on your phone.** In the ntfy app, add `https://ntfy.syracusehydrovac.com` as the server, and log in as `owner`. The password and topic name are in `.env` on the server. Subscribe to the topic and allow notifications.
8. **Connect the website and Twilio:**
   - Website: `PUBLIC_N8N_WEBHOOK_URL=https://n8n.syracusehydrovac.com/webhook/syracuse-hydrovac-dispatch`
   - TwiML Bin: `action="https://n8n.syracusehydrovac.com/webhook/syracuse-hydrovac-missed-call"`
9. **Test it.** Submit an emergency request on the site, then call the number and let it ring out. Check for the email, the alerts, and the voicemail.

## Sharing a server that already runs Traefik

If ports 80 and 443 are already used by Traefik, add this line to `.env` before running `./setup.sh`:

```
COMPOSE_FILE=compose.yml:compose.traefik.yml
```

Caddy is then skipped, and Traefik handles the web addresses and certificates through container labels. Traefik itself needs no changes if it has a `websecure` entrypoint and a `letsencrypt` certificate resolver. Memory limits stop this stack from starving the other sites. Add the DNS records before running setup, so the certificates can be issued.

## Adding an operator

Until you add an operator, leads go to `FALLBACK_OPERATOR_EMAIL` and your own ntfy topic. Give each operator a login that can read only their own topic:

```bash
docker compose exec ntfy ntfy user add acme
docker compose exec ntfy ntfy access acme acme-CHANGE-TO-RANDOM-TEXT read-only
```

Put that topic in the operator's `ntfy_topic` field. When their trial ends, run `docker compose exec ntfy ntfy user del acme`.

## Looking after it

- **Backups:** turn on your server provider's automatic backups. They cover the database and n8n's encryption key, without which saved credentials cannot be read. Backups hold customer details, so do not keep them longer than you need.
- **Changed `.env`?** Run `docker compose up -d`.
- **Problems?** Run `docker compose ps` and `docker compose logs --tail 50 n8n`.
- **Workflow updates:** `setup.sh` does not overwrite workflows after the first run. Import changed files in the n8n editor and select the credentials again.
- **Updates:** versions are fixed in `compose.yml`. Take a backup before changing them, and update regularly for security fixes.
