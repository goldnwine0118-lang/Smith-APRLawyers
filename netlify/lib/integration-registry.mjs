// Candidate integration registry. Entries are NOT installed, connected, licensed or price-verified.
// This is a planning gate only; it cannot authorize execution or make network calls.
const entries = [
  [
    "opencode",
    "OpenCode",
    "development",
    "local",
    "https://github.com/anomalyco/opencode"
  ],
  [
    "cline",
    "Cline",
    "development",
    "local",
    "https://github.com/cline/cline"
  ],
  [
    "n8n",
    "n8n",
    "automation",
    "self-host",
    "https://github.com/n8n-io/n8n"
  ],
  [
    "obsidian",
    "Obsidian",
    "knowledge",
    "local",
    "https://obsidian.md"
  ],
  [
    "libreoffice",
    "LibreOffice",
    "document",
    "local",
    "https://www.libreoffice.org"
  ],
  [
    "languagetool",
    "LanguageTool",
    "document",
    "self-host",
    "https://github.com/languagetool-org/languagetool"
  ],
  [
    "kokoro",
    "Kokoro TTS",
    "voice",
    "local",
    "https://github.com/hexgrad/kokoro"
  ],
  [
    "penpot",
    "Penpot",
    "design",
    "self-host",
    "https://github.com/penpot/penpot"
  ],
  [
    "obs",
    "OBS Studio",
    "media",
    "local",
    "https://obsproject.com"
  ],
  [
    "davinci",
    "DaVinci Resolve",
    "media",
    "manual",
    "https://www.blackmagicdesign.com/products/davinciresolve"
  ],
  [
    "ideogram",
    "Ideogram",
    "image",
    "cloud-review",
    "https://ideogram.ai"
  ],
  [
    "hedra",
    "Hedra",
    "video",
    "cloud-review",
    "https://www.hedra.com"
  ],
  [
    "withkai",
    "withkai",
    "ai",
    "unverified",
    null
  ],
  [
    "withkai-transcript",
    "withkai Transkrip",
    "voice",
    "unverified",
    null
  ],
  [
    "classai",
    "Classai Router",
    "ai",
    "unverified",
    null
  ],
  [
    "ollama",
    "Ollama",
    "ai",
    "local",
    "https://ollama.com"
  ],
  [
    "open-webui",
    "Open WebUI",
    "ai",
    "self-host",
    "https://github.com/open-webui/open-webui"
  ],
  [
    "searxng",
    "SearXNG",
    "research",
    "self-host",
    "https://github.com/searxng/searxng"
  ],
  [
    "whisper",
    "Whisper",
    "voice",
    "local",
    "https://github.com/openai/whisper"
  ],
  [
    "paddleocr",
    "PaddleOCR",
    "document",
    "local",
    "https://github.com/PaddlePaddle/PaddleOCR"
  ],
  [
    "comfyui",
    "ComfyUI",
    "media",
    "local",
    "https://github.com/comfyanonymous/ComfyUI"
  ],
  [
    "ffmpeg",
    "FFmpeg",
    "media",
    "local",
    "https://ffmpeg.org"
  ],
  [
    "qdrant",
    "Qdrant",
    "knowledge",
    "self-host",
    "https://github.com/qdrant/qdrant"
  ],
  [
    "gotenberg",
    "Gotenberg",
    "document",
    "self-host",
    "https://github.com/gotenberg/gotenberg"
  ],
  [
    "playwright",
    "Playwright",
    "development",
    "local",
    "https://github.com/microsoft/playwright"
  ],
  [
    "tesseract",
    "Tesseract",
    "document",
    "local",
    "https://github.com/tesseract-ocr/tesseract"
  ],
  [
    "docling",
    "Docling",
    "document",
    "local",
    "https://github.com/docling-project/docling"
  ]
];
export const integrations = Object.freeze(entries.map(([id,name,category,mode,reference])=>Object.freeze({id,name,category,mode,reference,status:'candidate'})));
export function integrationDecision({id,classification,attestation}={}) {
  const tool=integrations.find(x=>x.id===id);
  if (!tool || !['public','internal','confidential'].includes(classification)) return {decision:'deny',reason:'invalid-request'};
  if (tool.mode==='unverified') return {decision:'deny',reason:'provider-unverified'};
  if (!attestation || attestation.installed!==true || attestation.licenseReviewed!==true || attestation.zeroPaidApi!==true) return {decision:'deny',reason:'review-required'};
  if (tool.mode==='local'||tool.mode==='self-host') {
    if (attestation.isolated!==true || attestation.egressRestricted!==true) return {decision:'deny',reason:'isolation-required'};
    return {decision:'eligible-for-local-review',reason:'local-gates-met'};
  }
  if(classification!=='public') return {decision:'deny',reason:'private-data'};
  if(tool.mode==='cloud-review' && attestation.freeQuotaVerified===true && attestation.noPaidFallback===true && attestation.ownerApproved===true) return {decision:'eligible-for-cloud-review',reason:'public-only'};
  return {decision:'deny',reason:'manual-or-cloud-review-required'};
}
