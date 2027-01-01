# Madhushan Sandaruwan · Engineering Portfolio

Copyright © 2026 Madhushan Sandaruwan. All rights reserved.

This repository is provided for viewing and reference purposes only.
No permission is granted to use, copy, modify, distribute, sublicense, or create derivative works from any part of this code without prior written permission from the copyright holder.

The portfolio uses data files and a dependency-free Node.js build. GitHub Pages serves the generated HTML and CSS directly. Projects, experience, articles, contact links, and an email option for CV requests are available when JavaScript is disabled.

## Preview and build

Open [index.html](index.html) directly, or start a local web server from the repository root.

```sh
python3 -m http.server 5500
```

Visit [localhost:5500](http://localhost:5500). Use Node.js 18 or newer to regenerate and verify the site after editing the data, templates, or stylesheet.

```sh
node scripts/build.mjs
node scripts/build.mjs --check
node --test tests/portfolio.test.mjs
```

The build writes the homepage, [project archive](projects.html), pages under `projects/`, `css/main.css`, `robots.txt`, and `sitemap.xml`. Commit the generated files together with their source changes when publishing through GitHub Pages.

## Ask my portfolio

Open any portfolio page over HTTPS or localhost and select the floating robot in the lower-right corner. Its label is **Ask my portfolio** on desktop and **Ask** on mobile. You can ask in English or Singlish. On the first AI question, **Download & answer** saves a 397 MB model in this site's browser storage. **Use portfolio sources** gives an immediate answer from the published records. Opening the HTML directly from disk also supports source answers.

The browser ranks passages from published projects, work history, contact details, writing, and other enabled sections. When a question has too little matching text, the model can identify its topic in English and search again. It answers using the retrieved passages and the visitor’s question. Simple contact and workplace answers support Singlish phrasing. Longer technical answers can use English. Supporting links come from the cited portfolio records. Rebuild after editing the JSON to update the evidence.

Questions and generated answers stay on the device. The first model transfer comes from Hugging Face. Later visits reuse the cached weights until the browser clears the site's storage. Generation speed depends on the device. The pinned runtime and its license notices are under `assets/vendor/wllama-2.3.7/`. [Qwen3-0.6B model file](https://huggingface.co/unsloth/Qwen3-0.6B-GGUF/blob/50968a4468ef4233ed78cd7c3de230dd1d61a56b/Qwen3-0.6B-Q4_K_M.gguf) · [wllama](https://github.com/ngxson/wllama)

## Update the portfolio

- Edit `data/profile.json` for the introduction, profile image, contact details, CV request subject and message, and career highlights.
- Edit `data/projects.json` for project descriptions, features, links, and images. Use `featured: true` to select homepage projects. Keep each published `slug` stable so shared links continue to work. The build derives a slug from the name when the field is absent.
- Edit the other JSON files in `data/` for experience, skills, education, courses, writing, recommendations, and community work.
- Edit `data/site-config.json` to enable or disable sections, change the canonical site URL, or update the social preview image.
- Edit `scripts/home.mjs`, `scripts/projects.mjs`, and `scripts/site.mjs` for page markup, and `scss/main.scss` for styling. The older SCSS partials are reference files.

Keep public images and documents under `assets/`. Use `src` for project thumbnails and optional `gallerySrc` for full-size screenshots. Include descriptive `alt` text.

## Contact form

Configure the public EmailJS settings in `data/emailjs-config.json`. The browser loads EmailJS on the first submission. The `templateParams` object maps the form fields to the configured EmailJS template. The default template keys are `from_name`, `reply_to`, `subject`, `message`, and `to_email`.

**Request CV** opens the contact form with an editable subject and message from `profile.cvRequest`. Visitors add their name and email and submit the request. The portfolio owner can reply with the CV from their own files.

If EmailJS is disabled or its SDK is unavailable, the form opens a prefilled draft in the visitor’s email app. The email address also links directly to that app.

## GitHub Pages and search

Serve the repository root from the publishing branch in GitHub Pages. Set `site.canonicalUrl` in `data/site-config.json` to the published site URL and rebuild after changing it. The build generates canonical links, page descriptions, Open Graph and Twitter metadata, structured data, and a sitemap using that URL.
