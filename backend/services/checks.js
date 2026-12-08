// Same session checks for both mark and challenge
exports.sessionError = (session, user) => {
  if (!session) return { code: 404, error: 'Session not found' };
  if (session.batch !== user.batch) return { code: 403, error: 'This session is not for your batch' };
  if (session.status !== 'active' || session.expiresAt <= new Date())
    return { code: 400, error: 'The attendance window is closed' };
  return null;
};
