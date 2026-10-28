#!/bin/bash
# Enterprise Blogger Automated Publication

echo "🚀 Triggering Blogger API Publisher..."
node bloggerPublisher.js || node testBlog.js
