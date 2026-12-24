const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function validateTask(b) {
  const e = [];
  if (!b.title || b.title.trim().length < 3) e.push('Title min 3 chars.');
  if (!b.creator_id || isNaN(b.creator_id)) e.push('Creator required.');
  if (b.priority && !['low','medium','high','critical'].includes(b.priority)) e.push('Invalid priority.');
  if (b.status && !['draft','published','archived'].includes(b.status)) e.push('Invalid status.');
  if (b.difficulty && !['beginner','intermediate','advanced'].includes(b.difficulty)) e.push('Invalid difficulty.');
  return e;
}
function validateCreator(b) {
  const e = [];
  if (!b.name || b.name.trim().length < 2) e.push('Name min 2 chars.');
  if (b.email && !EMAIL_RE.test(b.email)) e.push('Invalid email.');
  return e;
}
function validateStep(b) {
  const e = [];
  if (!b.title || b.title.trim().length < 3) e.push('Step title required.');
  if (!b.instruction || b.instruction.trim().length < 5) e.push('Instruction required.');
  if (b.step_number && (isNaN(b.step_number) || b.step_number < 1)) e.push('Step number positive.');
  return e;
}
module.exports = { validateTask, validateCreator, validateStep };
