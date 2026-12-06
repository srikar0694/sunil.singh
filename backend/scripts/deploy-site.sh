#!/usr/bin/env bash
# Builds the React app and uploads it to the stack's bucket, then refreshes CloudFront.
# Usage: ./scripts/deploy-site.sh <stack-name>
set -euo pipefail
STACK="${1:-sunil-portfolio}"
out() { aws cloudformation describe-stacks --stack-name "$STACK" --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue" --output text; }

BUCKET=$(out BucketName)
DIST=$(out DistributionId)
export VITE_CDN_URL=$(out CdnUrl)
export VITE_API_URL=$(out ApiUrl)

cd "$(dirname "$0")/../../frontend"
npm ci
npm run build

# Long cache for hashed assets, no cache for the HTML shell. Never touch media/ or content/.
aws s3 sync dist/assets "s3://$BUCKET/assets" --cache-control "public, max-age=31536000, immutable" --delete
# Photos bundled with the site (starter content); uploads from the editor live under media/
[ -d dist/photos ] && aws s3 sync dist/photos "s3://$BUCKET/photos" --cache-control "public, max-age=86400"
aws s3 cp dist/index.html "s3://$BUCKET/index.html" --cache-control "no-cache"
aws cloudfront create-invalidation --distribution-id "$DIST" --paths "/index.html" "/" >/dev/null
echo "Deployed to $VITE_CDN_URL"
