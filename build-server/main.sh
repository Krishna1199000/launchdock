#!/bin/bash

# Enhanced build script with project type detection and serverless support
echo "🚀 Starting Enhanced Vercel Clone Build Process"

# Check if enhanced script exists, fallback to original if not
if [ -f "enhanced-script.js" ]; then
    echo "📦 Using enhanced build script with serverless support"
    exec node enhanced-script.js
else
    echo "⚠️  Enhanced script not found, falling back to original"
    exec node script.js
fi
