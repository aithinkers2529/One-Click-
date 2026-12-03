const fs = require('fs');
const path = require('path');
const os = require('os');
const PDFDocument = require('pdfkit');
const { SCORING_LIMITATIONS } = require('./scanners/riskAnalysisEngine');

const reportsDir = process.env.VERCEL
  ? path.join(os.tmpdir(), 'secscan-reports')
  : path.resolve(__dirname, '../../reports');
fs.mkdirSync(reportsDir, { recursive: true });

const SEVERITY_COLORS = {
  CRITICAL: '#DC2626',
  HIGH: '#EA580C',
  MEDIUM: '#D97706',
  LOW: '#2563EB',
  INFORMATIONAL: '#64748B',
};

/**
 * Generates a professional PDF security assessment report for a completed scan.
 */
function generateScanPdfReport(scan) {
  return new Promise((resolve, reject) => {
    const fileName = `security-report-${scan.id}.pdf`;
    const filePath = path.join(reportsDir, fileName);

    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    const stream = fs.createWriteStream(filePath);

    doc.pipe(stream);

    // Header Banner
    doc.rect(0, 0, doc.page.width, 95).fill('#0F172A');
    doc
      .fillColor('#FFFFFF')
      .fontSize(19)
      .font('Helvetica-Bold')
      .text('ONE-CLICK PRE-DEPLOYMENT SECURITY SCANNER', 50, 28);
    doc
      .fillColor('#93C5FD')
      .fontSize(10)
      .font('Helvetica')
      .text('Scan. Secure. Deploy.  |  Automated Pre-Deployment Security Assessment', 50, 56);

    doc.moveDown(3);
    doc.fillColor('#0F172A');

    // Metadata Box
    const startY = 115;
    doc.roundedRect(50, startY, doc.page.width - 100, 105, 6).stroke('#CBD5E1');

    doc.fontSize(11).font('Helvetica-Bold').text('Assessment Overview', 65, startY + 12);
    doc.fontSize(9.5).font('Helvetica');
    doc.text(`Project Name: ${scan.project?.projectName || 'N/A'}`, 65, startY + 32);
    doc.text(`Scan ID: ${scan.id}`, 65, startY + 48);
    doc.text(`Scan Type: ${scan.scanType}`, 65, startY + 64);
    doc.text(`Scan Date: ${new Date(scan.startedAt).toUTCString()}`, 65, startY + 80);

    // Score Box on Right
    const score = scan.securityScore ?? 0;
    const scoreColor = score >= 80 ? '#16A34A' : score >= 50 ? '#D97706' : '#DC2626';
    doc
      .fontSize(26)
      .font('Helvetica-Bold')
      .fillColor(scoreColor)
      .text(`${score}/100`, doc.page.width - 170, startY + 25, { width: 105, align: 'right' });
    doc
      .fontSize(10)
      .font('Helvetica-Bold')
      .fillColor('#334155')
      .text(`Overall Risk: ${scan.overallRisk || 'N/A'}`, doc.page.width - 190, startY + 62, {
        width: 125,
        align: 'right',
      });
    doc
      .fontSize(8.5)
      .font('Helvetica')
      .fillColor('#64748B')
      .text(`Status: ${scan.status}`, doc.page.width - 190, startY + 78, {
        width: 125,
        align: 'right',
      });

    // Findings Summary
    const vulns = scan.vulnerabilities || [];
    const counts = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0, INFORMATIONAL: 0 };
    for (const v of vulns) {
      if (counts[v.severity] !== undefined) counts[v.severity] += 1;
    }

    doc.y = startY + 125;
    doc.fillColor('#0F172A').fontSize(13).font('Helvetica-Bold').text('Findings Summary');
    doc.moveDown(0.4);
    doc
      .fontSize(10)
      .font('Helvetica')
      .fillColor('#334155')
      .text(
        `Total Findings: ${vulns.length}   |   Critical: ${counts.CRITICAL}   |   High: ${counts.HIGH}   |   Medium: ${counts.MEDIUM}   |   Low: ${counts.LOW}   |   Info: ${counts.INFORMATIONAL}`
      );

    doc.moveDown(1);

    // Detailed Findings
    doc.fillColor('#0F172A').fontSize(13).font('Helvetica-Bold').text('Detailed Findings & Remediation');
    doc.moveDown(0.5);

    if (vulns.length === 0) {
      doc
        .fontSize(10)
        .font('Helvetica')
        .fillColor('#16A34A')
        .text('No vulnerabilities were detected by the automated checks in this scan.');
    } else {
      vulns.forEach((v, idx) => {
        if (doc.y > doc.page.height - 170) {
          doc.addPage();
        }

        const sevColor = SEVERITY_COLORS[v.severity] || '#334155';
        doc
          .fontSize(10.5)
          .font('Helvetica-Bold')
          .fillColor(sevColor)
          .text(`[${v.severity}] ${idx + 1}. ${v.title}`);

        doc
          .fontSize(9)
          .font('Helvetica')
          .fillColor('#475569')
          .text(`Category: ${v.category}  |  Scanner: ${v.scannerName}  |  Resource: ${v.affectedResource}`);

        doc.moveDown(0.2);
        doc.fillColor('#1E293B').text(`Description: ${v.description}`);
        doc.fillColor('#334155').text(`Evidence: ${v.evidence}`);
        doc.fillColor('#0F172A').font('Helvetica-Bold').text('Recommended Fix: ', { continued: true });
        doc.font('Helvetica').text(v.recommendation);

        doc.moveDown(0.7);
      });
    }

    // Scanning Limitations Section
    if (doc.y > doc.page.height - 140) {
      doc.addPage();
    }
    doc.moveDown(0.8);
    doc.fillColor('#0F172A').fontSize(12).font('Helvetica-Bold').text('Scanning Limitations & Disclaimer');
    doc.moveDown(0.3);
    doc.fontSize(8.8).font('Helvetica').fillColor('#475569');
    for (const limitation of SCORING_LIMITATIONS) {
      doc.text(`• ${limitation}`);
    }

    doc.end();

    stream.on('finish', () => resolve({ fileName, filePath }));
    stream.on('error', reject);
  });
}

module.exports = { generateScanPdfReport, reportsDir };
