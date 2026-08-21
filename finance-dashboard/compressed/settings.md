# compressed/settings.md
Routes: PUT /api/v1/settings/profile, PUT /settings/password, POST /settings/logout-everywhere, GET /settings/export, DELETE /settings/account — all auth-scoped
Pattern reference: settings.service.js DI (auth.service.js); toSafeUser() now shared util (server/utils/toSafeUser.js), returns derived `hasPassword` bool never the hash
Pages: client/src/pages/{Settings,SettingsSecurity,SettingsData}.jsx + shared SettingsTabs.jsx nav (routes: /settings, /settings/security, /settings/data)
Scope: Profile/Security/Data only — Notifications + AI Preferences tabs deferred (no backing feature), avatar upload deferred (no file storage)
Gotcha: account deletion cascades to Holding/Transaction/Budget/Watchlist via deleteAllForUser/deleteForUser repo methods — test only against mongodb-memory-server, never real Atlas
Security: password change + account deletion both re-verify current password via bcrypt before proceeding; password change also invalidates refresh token (forces re-login)
