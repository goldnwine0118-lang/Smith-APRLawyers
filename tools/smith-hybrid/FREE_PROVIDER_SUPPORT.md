# Free-first support candidates — 25 Dec 2026

This isolated pilot expands Smith's local adapter with a **disabled-by-default** supporting cloud policy. No real provider calls or account changes were made.

| Provider | Candidate model | Public plan conditions |
|---|---|---|
| OpenRouter | openrouter/free | Free model routing, 50 requests/day on accounts without purchased credits, 20/min; never add paid model fallbacks; send zero-price filter and deny provider data collection. |
| Groq | openai/gpt-oss-120b | Free-plan public limits 100 requests/day, 200k tokens/day, 10 rpm, 8k tpm; confirm organization/model limits. |
| Gemini | gemini-3.5-flash-lite | Eligibility and exact quotas vary by project; unbilled project only. Free-tier content may be used to improve services; no confidential data. |
| Cloudflare Workers AI | @cf/openai/gpt-oss-20b | Up to 10k daily neurons on Free plan; verify current model eligibility and remaining quota. Do not use an account configured for paid overages. |
| Classai | Not chosen | No verified available package/entitlement or safe approval for spend. Disabled, not removed. |

Sources: [OpenRouter](https://openrouter.ai/docs/faq), [price constraints](https://openrouter.ai/docs/guides/routing/provider-selection), [Groq](https://console.groq.com/docs/rate-limits), [Gemini pricing](https://aistudio.google.com/docs/pricing), [Gemini rate limits](https://aistudio.google.com/docs/rate-limits), [Cloudflare pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/), [Cloudflare compatible endpoint](https://developers.cloudflare.com/workers-ai/configuration/open-ai-compatibility/).

Pilot interface: `createFreeSupportRouter` from `free-support.mjs`. Normal request or any unknown/confidential classification goes only to local. Only deliberately selected public/synthetic requests with mode `free-support` can use supporting candidates. Credentials must come from a private runtime secret store. A trusted account verifier must supply successful evidence for exact provider/model, plan free, no paid fallback, current quota and 0 additional cost; evidence expires after 15 minutes. The default verifier denies every cloud request. The verifier interface is not a live implementation; never manufacture the proof in production or use test fixtures as authorization. An admin must confirm account-level eligibility, possible fees, model quota and privacy first. No account quotas or API keys were configured here. Budget, billing and privacy controls must be revalidated on actual accounts before enabling.

Explicit 401/402/403/404/429/503 provider rejection falls through to the next verified candidate and finally local. Network uncertainty or malformed responses fail closed without retry. Dedupe identical in-flight requests; no persistent cache of text. Cloudflare requires actual account ID and restricted token; no automatic billing setup or gateway creation. Classai package availability, model IDs, remaining token quota and spending authorization must be verified independently; no direct Classai call is possible in this pilot.

Synthetic fixtures mock provider responses and verify routing controls. These do not prove external provider connectivity, tool calling, quota, billing or performance. Production remains unchanged.
