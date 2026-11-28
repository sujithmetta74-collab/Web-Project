const fs = require('fs');
const { validationResult } = require('express-validator');

// Stops the request with a 400 if any express-validator rule failed
module.exports = (req, res, next) => {
  const result = validationResult(req);
  if (result.isEmpty()) return next();
  if (req.file) fs.unlink(req.file.path, () => {}); // don't keep an upload for a rejected form
  const errors = result.array().map((e) => e.msg);
  res.status(400).json({ message: errors[0], errors });
};
