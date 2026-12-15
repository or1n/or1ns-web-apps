# BCP-style stack for the web apps: on this PC now, on the NAS later

Source: your mail "Mail-Eric-def" (what you read on the BCP intranet page and wiki) plus general knowledge of each open-source project.
I have not seen the BCP wiki itself. Treat every "BCP does X" below as "the mail says BCP does X". Licences are from memory of each project:
check the project page before relying on one.

## 1. Short answer

Yes. Nearly every BCP part is open source or has an open-source twin, all of it runs on one PC with Docker (you have Docker 29 and kubectl
installed), and the same files move to a NAS or a small server later. The two exceptions are commercial products with free or open
substitutes (Kasten backups, Aqua scanning). The work you do at home (container, pipeline, GitOps, OIDC login, Postgres, secrets,
metrics) is language-independent, so it transfers to the PBA even though the BCP standard backend is ASP.NET and your apps are Node.

## 2. Part by part

| BCP part (from the mail) | Open source? | Home substitute | Notes |
|---|---|---|---|
| Kubernetes | yes (Apache 2) | k3d or kind on Docker Desktop; k3s on a NAS or mini PC | k3d is the lightest for a laptop |
| Containerfile / container build | yes | Docker or Podman, same file | write one `Containerfile`; non-root, read-only filesystem |
| GitLab with generic pipeline | GitLab CE is open (MIT) | GitLab CE container, or Forgejo/Gitea (lighter), or GitHub Actions | the pipeline YAML is the portable part; names of jobs differ |
| Versions from commit messages | yes | semantic-release or a 30-line script (you already bump versions in `release.mjs`) | use `feat:` / `fix:` prefixes from day one |
| Argo CD (GitOps) | yes (Apache 2) | Argo CD in the local cluster | watches a manifests folder; rollback is a Git revert |
| NGINX / Traefik | yes | NGINX image for static files; Traefik or Caddy as ingress | Caddy gives automatic HTTPS and is the easiest at home |
| ASP.NET Core / .NET 10 | yes (MIT) | .NET SDK, free | only needed if you build the PBA backend in .NET |
| PostgreSQL via CloudNativePG | yes (Apache 2) | same operator in the local cluster, or a plain Postgres container | operator handles failover and backups to S3 |
| Backups (Kasten, hourly local + daily S3) | Kasten is commercial (free tier for few nodes) | Velero (Apache 2) for volumes, CloudNativePG's own backup to S3-compatible storage (MinIO or Cloudflare R2) | restore tests matter more than the tool |
| Keycloak (OIDC/OAuth2) | yes (Apache 2) | Keycloak container, or Authentik / Zitadel | build against plain OIDC so any of them works |
| Conjur / External Secrets | External Secrets Operator is open; Conjur OSS exists | External Secrets with a local store, or SOPS + age encrypted files in Git | rule stays: no secret in Git in clear text |
| Prometheus and logging | yes | Prometheus + Grafana, Loki for logs | add a `/metrics` endpoint to each server |
| Trivy / Aqua image scan | Trivy is open (Apache 2); Aqua is commercial | Trivy in the pipeline | also Syft for the SBOM |
| Kyverno policies | yes (Apache 2) | Kyverno in the local cluster | e.g. refuse containers that run as root |
| Cosign signed builds | yes (Apache 2) | Cosign in the pipeline | |
| OpenAPI | yes | generate from your route table (roadmap G12) | |

## 3. What you need on this PC (localhost only, no domain)

1. Docker Desktop (present). Add `k3d` (`winget install k3d`) and `helm` when you reach H2.
2. A local name instead of a domain: use `*.localhost` (for example `hub.localhost`, `auth.localhost`). Browsers resolve it to
   127.0.0.1 with no hosts-file edit, it counts as a secure context, and the new Host check in `shared/node/guard.mjs` already accepts it.
3. Local HTTPS if a test needs it: `mkcert` makes a trusted local certificate; Caddy can use it.
4. Simulated server: one `compose.yaml` that runs hub, Keycloak and Postgres together, then the same images in k3d. If compose works first,
   the cluster step is mostly writing manifests.

## 4. Order of work (best practice, cheapest benefit first)

1. Make the apps config-driven (roadmap G6): no hard-coded origin or port.
2. Containerise the hub (H1): non-root, data in a volume, health check `/__health`. This alone forces you to remove PC-specific paths.
3. Put the checks in a pipeline file (G9) that runs inside a container; same file later on GitLab.
4. Login (C1 + H4): Keycloak plus authorization code flow with PKCE, handled by the server (BFF), session cookie only (HttpOnly, SameSite).
5. Database (H5): decide SQLite vs Postgres (section 6) before adding more tables.
6. GitOps (H3), secrets (H6), metrics (H7), supply chain (H8).

## 5. Cloudflare and the NAS later

- Domains: buy at Cloudflare Registrar (sold at cost). DNS is then in Cloudflare.
- Reaching the NAS from outside without opening ports: Cloudflare Tunnel (`cloudflared`, free). Cloudflare Access can add a login in front
  as a second layer. Check the free-plan terms for streaming-heavy use; apps like these are fine.
- Certificates: Cloudflare terminates TLS for the tunnel; inside the LAN use Caddy or cert-manager with DNS-01.
- NAS runtime: simplest is Docker Compose through the NAS's container manager. k3s on a NAS works on x86 models with enough RAM, but costs
  maintenance; a small mini PC running k3s is cleaner. Decide when you have the hardware; nothing built in H1 to H4 depends on it.
- Before anything is reachable from outside: C1 (login) done, `allowedHosts` in `shared/security.json` set to your domain names,
  G4/G7 closed, and the pre-release gate in this roadmap passed.

## 6. Decisions you need to make (my recommendation first)

| Decision | Recommendation | Reason |
|---|---|---|
| Backend language for your own apps | keep Node | zero dependencies, 248 tests, working; rewriting costs a lot and gains little |
| Backend for the PBA | follow the BCP: ASP.NET Core | platform standard; the pipeline, scans and support only cover it |
| Frontend | keep Lit + lit-html, add TypeScript gradually | same stack for both, static files in NGINX |
| Database for your apps | stay on SQLite until a second writer or hosting forces Postgres; use a Postgres container only to practise H5 | your data is single-user and file backups are proven; Postgres adds ops cost |
| Database for the PBA | Postgres (CloudNativePG) | multi-user, needed by the platform |
| Login | OIDC with Keycloak locally | same protocol as work |
| Orchestration at home | compose first, k3d second | learn the manifests without running a cluster all day |

## 7. Limits of this research

- I did not open the BCP intranet or wiki; only your mail. Version numbers, required Kyverno rules, and the exact pipeline stages must be
  read there.
- Licences and free-tier terms (Kasten, Cloudflare, Aqua) change; verify before you depend on them.
- Official guidance cited in the mail (RFC 9700 for OAuth, NCSC web guidelines, OWASP ASVS 5.0) I did not re-fetch today.
- Rules of work vs. home: do not copy BCP documents, configuration or any real data into your private repos or into any AI tool without
  the security approval your mail already asks for.
