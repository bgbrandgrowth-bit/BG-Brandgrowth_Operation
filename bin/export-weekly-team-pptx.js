#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

let inputData = '';

function run(jsonStr) {
  try {
    const data = JSON.parse(jsonStr);
    const { exportToPowerPointBuffer } = require('../lib/export-pptx.ts');
    
    exportToPowerPointBuffer(data).then(({ buffer, fileName }) => {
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
  const content = fs.readFileSync(process.argv[3], 'utf8');
  run(content);
} else {
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', chunk => { inputData += chunk; });
  process.stdin.on('end', () => { run(inputData); });
}
