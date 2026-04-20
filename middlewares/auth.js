// Ensure user is authenticated
const ensureAuthenticated = (req, res, next) => {
  if (req.session.user) {
    return next();
  }
  req.flash('error_msg', 'Please log in to access this page');
  res.redirect('/auth/login');
};

// Ensure user is NOT authenticated (for login/register pages)
const ensureGuest = (req, res, next) => {
  if (!req.session.user) {
    return next();
  }
  res.redirect(`/${req.session.user.role}/dashboard`);
};

// Role-based access control factory
const ensureRole = (...roles) => {
  return (req, res, next) => {
    if (!req.session.user) {
      req.flash('error_msg', 'Please log in to access this page');
      return res.redirect('/auth/login');
    }
    if (!roles.includes(req.session.user.role)) {
      req.flash('error_msg', 'Access denied: Insufficient permissions');
      return res.redirect(`/${req.session.user.role}/dashboard`);
    }
    next();
  };
};

module.exports = { ensureAuthenticated, ensureGuest, ensureRole };
