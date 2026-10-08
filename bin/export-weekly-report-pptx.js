#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

// Allow reading JSON from stdin or argument file
let inputData = '';

function run(jsonStr) {
  try {
    const data = JSON.parse(jsonStr);
    const { generateWeeklyReportPptxBuffer } = require('../lib/weekly-report-pptx.ts');
    
    generateWeeklyReportPptxBuffer(data).then(({ buffer, fileName }) => {
      // If output file specified
      const outPath = process.argv[2];
      if (outPath && !outPath.startsWith('-')) {
        fs.writeFileSync(outPath, buffer);
        console.error('PPTX written to ' + outPath);
      } else {
        process.stdout.write(buffer);
      }
    }).catch(err => {
      console.error('PPTX generation error:', err);
      process.exit(1);
    });
  } catch (err) {
    console.error('Invalid JSON input:', err.message);
    process.exit(1);
  }
}

if (process.argv[3]) {
  // Read from file path
  const content = fs.readFileSync(process.argv[3], 'utf8');
  run(content);
} else {
  // Read from stdin
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', chunk => { inputData += chunk; });
  process.stdin.on('end', () => { run(inputData); });
}
