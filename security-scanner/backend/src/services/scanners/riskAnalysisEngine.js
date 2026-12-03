const SEVERITY_PENALTIES = {
  CRITICAL: 25,
  HIGH: 15,
  MEDIUM: 8,
  LOW: 3,
  INFORMATIONAL: 0,
};

const SCORING_LIMITATIONS = [
  'The security score (0–100) reflects automated pre-deployment checks only and is NOT proof that the application is completely secure.',
  'Automated passive URL checks cannot detect business-logic flaws, broken access control, or authenticated vulnerabilities.',
  'External CLI scanners (Gitleaks, OSV-Scanner, OWASP ZAP) depend on environment availability; fallback engines are noted in scan logs.',
];

/**
 * Deduplicates findings and calculates a transparent security score and risk level.
 */
function analyzeRisk(rawFindings = []) {
  const seen = new Set();
  const findings = [];

  for (const item of rawFindings) {
    const key = `${(item.title || '').toLowerCase()}::${(item.affectedResource || '').toLowerCase()}::${(item.category || '').toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    findings.push(item);
  }

  const severityCounts = {
    CRITICAL: 0,
    HIGH: 0,
    MEDIUM: 0,
    LOW: 0,
    INFORMATIONAL: 0,
  };

  let totalDeduction = 0;
  for (const f of findings) {
    const sev = SEVERITY_PENALTIES[f.severity] !== undefined ? f.severity : 'INFORMATIONAL';
    severityCounts[sev] += 1;
    totalDeduction += SEVERITY_PENALTIES[sev];
  }

  const securityScore = Math.max(0, 100 - totalDeduction);

  let overallRisk = 'MINIMAL';
  if (severityCounts.CRITICAL > 0 || securityScore < 40) {
    overallRisk = 'CRITICAL';
  } else if (severityCounts.HIGH > 0 || securityScore < 65) {
    overallRisk = 'HIGH';
  } else if (severityCounts.MEDIUM > 0 || securityScore < 85) {
    overallRisk = 'MEDIUM';
  } else if (severityCounts.LOW > 0 || securityScore < 100) {
    overallRisk = 'LOW';
  }

  return {
    findings,
    severityCounts,
    totalFindings: findings.length,
    securityScore,
    overallRisk,
    deductionApplied: totalDeduction,
    scoringLimitations: SCORING_LIMITATIONS,
  };
}

module.exports = { analyzeRisk, SEVERITY_PENALTIES, SCORING_LIMITATIONS };
