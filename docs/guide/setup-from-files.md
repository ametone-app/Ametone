# Set Up From Files

A server that starts ready, without the setup card. For Compose files in Git, NixOS or Ansible.

## The Admin Account

Name it in `docker-compose.yml`. It is made at the first start, and an account that exists is never changed.

```yaml docker-compose.yml
environment:
  AMETONE_ADMIN_USER: admin
  AMETONE_ADMIN_PASSWORD: change-me-later
```

> **This password stays readable in the file.** Change it in Settings › Account after the first start and delete the line, or
> keep it in a file of its own.

## The Password in Its Own File

1. **Write the password into a file.** `admin-password.txt`, beside `docker-compose.yml`: one line, at least 8 characters.
2. **Hand it to the server.**

   ```yaml docker-compose.yml {7,8,9,10,12,13,14}
   services:
     ametone:
       image: sakhund/ametone:latest
       # ports, volumes and the rest as before
       environment:
         SAVE_DIRECTORY: /music
         AMETONE_ADMIN_USER: admin
         AMETONE_ADMIN_PASSWORD_FILE: /run/secrets/ametone_admin
       secrets:
         - ametone_admin

   secrets:
     ametone_admin:
       file: ./admin-password.txt
   ```

`AMETONE_SETUP_CODE_FILE` and `REMOTE_ACCESS_SECRET_FILE` work the same way.

## Extra Headers

For a server that uses another server's library (`REMOTE_URLS`) behind a login proxy. `AMETONE_REMOTE_HEADERS_FILE` names a
file like this one:

```json
{
  "https://music.example": {
    "CF-Access-Client-Id": "<id>.access",
    "CF-Access-Client-Secret": "<secret>"
  }
}
```

These win over the ones in Settings, which shows their names only.

- **[All Settings](configuration.md):** every other variable.
