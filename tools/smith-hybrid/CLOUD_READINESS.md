# Cloud readiness — free-first, 25 December 2026

The branch contains tested Smith local pilot scripts. This is preparation, not provisioning. Do not create any resource before account-specific included quota and no-charge controls are inspected. No cloud provider has been activated by these files. No confidential evidence or client data on third-party test infrastructure.

| Platform | Intended role | Safe initial selection / gate |
|---|---|---|
| GitHub Codespaces | Development, test, CPU pilot | Personal included quota 120 core-hours and 15 GB-month; 2-core/8GB/32GB machine only if included quota is available and budget stops usage at zero additional spend. On a 2-core machine the compute allowance corresponds to 60 active hours/month; storage is measured separately. Stop workspace when not needed. The devcontainer installs pinned dependencies and tests; GGUF download is opt-in only, not automatically performed. Do not expose ports publicly. |
| Oracle Cloud | Primary persistent Linux pilot if eligible | Ampere A1 ARM, up to 2 OCPU/12GB in Always Free quota; verify availability, home region and free label on every resource. 200 GB block storage shared allowance. No paid upgrade. Pinned Linux ARM64 llama.cpp bootstrap prepared; actual A1 runtime/inference still requires a synthetic test. Idle reclaim possible; keep backup/checkpoint, no artificial keep-alive to bypass policy. |
| Google Cloud | Lightweight API/control-plane only | US-region eligible e2-micro/standard disk <=30 GB. Insufficient RAM for the tested model. Compute Free Tier is not a zero-overage guarantee; verify billing and IPv4/network charges, avoid creating if no hard spending control. |
| Render | Staging frontend/lightweight API | One free web service only if workspace and plan confirmed. 750 instance hours shared/month; 15 minute sleep; ephemeral filesystem; usage and billing gate. No private legal files, no secret service credentials, no production change. |
| Koyeb | Small API microservice only | Free instance 512MB RAM, 0.1 vCPU, 2GB SSD, eligible region. Verify account and free resource limits. Not for local model or durable agent. |
| AWS | Temporary development sandbox | Free account plan and eligible credits only, up to 6 months or until credits run out. Do not upgrade to paid or activate paid-only services. Not a perpetual free VM guarantee. |

Official sources: [GitHub](https://docs.github.com/en/billing/reference/product-usage-included), [Oracle](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm), [Google](https://docs.cloud.google.com/free/docs/free-cloud-features), [Render](https://render.com/docs/free), [Koyeb](https://www.koyeb.com/docs/reference/instances), [AWS](https://aws.amazon.com/free/free-tier-faqs/).

Start with account verification, then a synthetic test on the separately scoped development environment. Keep all provider keys in platform secrets. Only deploy after successful verification and a separate production approval. Do not use Codespaces or free hosting to keep a public local inference server running 24/7.
