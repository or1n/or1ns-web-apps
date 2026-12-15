# Deploy files (H3, H4, H6, H8) — written, not yet run

These files describe the hub the way a Kubernetes platform (Argo CD, CloudNativePG, Keycloak, External Secrets, Trivy, Cosign) expects it.
Nothing here has been applied to a cluster: Docker/Kubernetes did not run on this PC when they were written (virtualization was off).
Treat each file as a first draft to apply to the local k3d cluster (roadmap H2) and then correct.

| Path | Purpose |
|---|---|
| `k8s/base/` | Deployment (non-root, read-only filesystem, probes on `/__health`), Service, Ingress, NetworkPolicy, volume claims |
| `k8s/overlays/{dev,acc,prod}/` | One namespace per environment, with its own host name, image tag and settings |
| `argocd/application.yaml` | Argo CD watches `deploy/k8s/overlays/dev` in Git and applies it (rollback is a Git revert) |
| `keycloak/compose.keycloak.yaml` | A local Keycloak for the login core (`shared/node/auth`), run next to the hub |
| `external-secrets.yaml` | Secrets come from a secret store, never from Git |
| `../.gitlab-ci.yml` | Pipeline stages in the shape of the platform's generic pipeline: test, build, scan, SBOM, sign |

Apply locally (after `k3d cluster create`): `kubectl apply -k deploy/k8s/overlays/dev`
