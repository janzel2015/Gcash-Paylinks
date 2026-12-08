# Run in paylinks/ folder. Prompts in terminal (values are not saved to a file).
vercel link
vercel env add ADMIN_USERNAME production
vercel env add ADMIN_PASSWORD production
vercel env add ADMIN_MPIN production
vercel env add ADMIN_SESSION_SECRET production
vercel --prod
