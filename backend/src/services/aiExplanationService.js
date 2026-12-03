const env = require('../config/env');

function buildDeterministicExplanation(vuln) {
  const category = (vuln.category || '').toLowerCase();

  let whyItMatters =
    'Leaving this weakness unresolved before deployment exposes your application to preventable security risks in production.';
  let possibleImpact =
    'Attackers may exploit this misconfiguration or weakness to compromise data confidentiality, integrity, or user trust.';
  let howToVerify =
    'Apply the recommended fix, redeploy or re-package your application, and run a fresh scan to confirm the finding is resolved.';

  if (category.includes('ssl') || category.includes('tls') || category.includes('transport')) {
    whyItMatters =
      'Transport layer security protects data in transit (credentials, session tokens, and user data) from eavesdropping and man-in-the-middle tampering.';
    possibleImpact =
      'Network attackers on untrusted Wi-Fi or intermediate networks could intercept traffic, steal session cookies, or trigger browser security warnings that block users.';
    howToVerify =
      'Verify with `curl -I https://your-domain` or SSL Labs / re-run the URL scan to confirm valid TLS 1.2/1.3 and automatic HTTP-to-HTTPS 301/308 redirects.';
  } else if (category.includes('header')) {
    whyItMatters =
      'HTTP security headers instruct browsers how to enforce content restrictions, prevent framing, and protect against XSS and MIME-sniffing.';
    possibleImpact =
      'Missing headers reduce defense-in-depth, making clickjacking, cross-site scripting (XSS), or protocol downgrade attacks easier to execute.';
    howToVerify =
      'Inspect response headers in browser DevTools (Network tab) or with `curl -I <url>`, then re-run the URL scan.';
  } else if (category.includes('secret') || category.includes('credential')) {
    whyItMatters =
      'Hardcoded secrets in source code can be extracted by anyone with repository, build artifact, or client-bundle access.';
    possibleImpact =
      'Unauthorized access to cloud accounts, databases, payment processors, or third-party APIs, leading to data breaches or financial loss.';
    howToVerify =
      'Rotate the exposed credential immediately, remove it from source files and git history, load it from environment variables, and re-run the ZIP scan.';
  } else if (category.includes('dependenc')) {
    whyItMatters =
      'Third-party packages with known CVEs are frequently targeted by automated exploit scanners immediately after disclosure.';
    possibleImpact =
      'Depending on the advisory, vulnerable dependencies can allow remote code execution, denial of service, prototype pollution, or data leakage.';
    howToVerify =
      'Update the dependency in your manifest and lockfile, run `npm audit` or `pip-audit`, and re-upload the updated ZIP archive for scanning.';
  }

  return {
    source: 'deterministic',
    whatIsTheIssue: `${vuln.title}. ${vuln.description} (Evidence: ${vuln.evidence})`,
    whyItMatters,
    possibleImpact,
    howToFix: vuln.recommendation,
    howToVerify,
  };
}

/**
 * Generates a structured 5-part explanation strictly grounded in verified scanner evidence.
 * Uses an external LLM when AI_API_KEY is configured, with deterministic fallback.
 */
async function explainVulnerability(vuln) {
  if (!env.aiApiKey) {
    return buildDeterministicExplanation(vuln);
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);

    const prompt = [
      'You are a cybersecurity engineer explaining a single verified scanner finding.',
      'STRICT RULES: Only explain the verified scanner evidence provided below. Do NOT invent new vulnerabilities or claim unverified issues.',
      `Finding Title: ${vuln.title}`,
      `Category: ${vuln.category}`,
      `Severity: ${vuln.severity}`,
      `Affected Resource: ${vuln.affectedResource}`,
      `Scanner: ${vuln.scannerName}`,
      `Description: ${vuln.description}`,
      `Evidence: ${vuln.evidence}`,
      `Recommended Fix: ${vuln.recommendation}`,
      '',
      'Respond ONLY with valid JSON containing keys: whatIsTheIssue, whyItMatters, possibleImpact, howToFix, howToVerify.',
    ].join('\n');

    const response = await fetch(`${env.aiApiBaseUrl.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.aiApiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: env.aiModel,
        temperature: 0.2,
        messages: [
          { role: 'system', content: 'You output concise, accurate JSON security remediation guidance.' },
          { role: 'user', content: prompt },
        ],
      }),
    });
    clearTimeout(timer);

    if (!response.ok) {
      return buildDeterministicExplanation(vuln);
    }

    const data = await response.json();
    const rawContent = data?.choices?.[0]?.message?.content || '';
    const jsonMatch = rawContent.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return buildDeterministicExplanation(vuln);
    }

    const parsed = JSON.parse(jsonMatch[0]);
    if (!parsed.whatIsTheIssue || !parsed.howToFix) {
      return buildDeterministicExplanation(vuln);
    }

    return {
      source: 'ai',
      whatIsTheIssue: String(parsed.whatIsTheIssue),
      whyItMatters: String(parsed.whyItMatters || ''),
      possibleImpact: String(parsed.possibleImpact || ''),
      howToFix: String(parsed.howToFix),
      howToVerify: String(parsed.howToVerify || ''),
    };
  } catch {
    return buildDeterministicExplanation(vuln);
  }
}

module.exports = { explainVulnerability, buildDeterministicExplanation };
