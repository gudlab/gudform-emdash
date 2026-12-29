1. Create a GudForm account at [gudform.com](https://www.gudform.com) and an API key under Dashboard, Settings, API keys. The key starts with `ff_` and is shown once.
2. Install this plugin from the EmDash registry (or from a local `file:` path while developing). EmDash will ask you to allow `network:request` to `gudform.com` and `www.gudform.com`.
3. Open GudForm, Settings in the EmDash admin and paste the API key. Leave the API base URL empty unless you are pointing at `https://www.gudform.com/api/v1`.
4. Open GudForm, Forms. Copy the Portable Text block slug or the iframe snippet for each form.
5. To render the form on the public site, install `@gudlab/gudform-emdash-site` in the theme. Registry plugins cannot inject HTML or Portable Text renderers. See the repository README for the site package steps.
