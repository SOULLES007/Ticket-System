// Server configuration for /support path routing
// This file shows the modifications needed to serve the app on /support path

// Add this near the top where other requires are
const pathPrefix = '/support';

// Modify the static file serving section (around line 784) to:
if (process.env.NODE_ENV === 'production') {
  // Serve static files with /support prefix
  app.use(pathPrefix, express.static(path.join(__dirname, 'build')));

  // Handle React routing under /support, return all requests to React app
  app.get(pathPrefix + '/*', (req, res) => {
    res.sendFile(path.join(__dirname, 'build', 'index.html'));
  });
}

// NOTE: Keep all /api routes as they are - they don't need the prefix
// The React app will make API calls to /api/* which nginx will handle
