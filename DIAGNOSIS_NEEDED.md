
Please help me diagnose the role issue. Can you provide the following information:

## 1. **Browser Console Logs**
Open Developer Tools (F12) → Console tab, try to login, and share ALL logs that start with:
- `[login]` - shows roles during login
- `[checkAuth]` - shows roles during auth check
- `Extracted roles:` - any role extraction logs

## 2. **Which User Are You Testing With?**
- [ ] admin@bgdgm.com (should go to dashboard)
- [ ] chandara@bgdgm.com (Operation Director - should go to dashboard)
- [ ] votey@bgdgm.com (IT Assistant - should go to dashboard)
- [ ] lbc@bgdgm.com (Client - should go to client portal)
- [ ] Other: _______________

## 3. **What Actually Happens?**
- [ ] Get an error message (what does it say?)
- [ ] Redirect to wrong page (which page?)
- [ ] Page loads blank/stuck
- [ ] Other: _______________

## 4. **Expected vs Actual**
What should happen: Staff users → Dashboard (/)
What actually happens: _______________

Once you provide this info, I can pinpoint exactly what's wrong with the role extraction logic.
