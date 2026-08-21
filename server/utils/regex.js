// Escapes regex special characters so user-supplied search text is treated as
// literal characters, not a regex pattern — avoids ReDoS from crafted input.
function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = { escapeRegex };
