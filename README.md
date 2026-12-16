# Flier - Fly through the clutter.

Ever walk into a building and find yourself met with a wall of flyers? It's messy, overwhelming, and for organizations looking to advertise, it adds a level of unnecessary competition amongst communities.

**Flier** is a web application that will provide NYU organizations the chance to share their flyers equitably for students to view and commit to comfortably. 

# Product Vision

For NYU students and student organizations, Flier is a web application that makes discovering and promoting campus events easier, more accessible, and more equitable. Unlike NYU Engage and traditional paper flyers, Flier provides a simple centralized platform where organizations can share events and students can discover, save, follow, and plan for events that fit their interests and schedules.

# Tech Stack

- **Front end:** React 19, React Router 7, Vite 8, and Tailwind CSS 4.
- **Back end:** Node.js, Express 5, and Mongoose 9.
- **Data and authentication:** MongoDB, JSON Web Tokens, and `express-validator`.
- **Image uploads:** Multer with Cloudinary storage.
- **Development checks:** ESLint; Mocha, Chai, and c8 for backend tests and coverage.

# Core Team

1. Andrew Nunez (aan9558) | [Link to GitHub](https://github.com/aan9558-star)
2. Dan Yong (dy2471) | [Link to GitHub](https://github.com/dansyong)
3. Mohiuddin Syed (ms15387) | [Link to GitHub](https://github.com/ms15387)
4. Raihan Zaman (rz2957) | [Link to GitHub](https://github.com/raihanzaman)

# Ideation - How did we get here?

When thinking of problems that could be solved by a web-app, Dan thought back to seeing the wall in NYU's Bobst Library that is always cluttered with club flyers. Tons of clubs "overwrite" others and it's hard to intentionally gain traction when there's so much competition. Flier was born from this problem, seeking to reduce friction for club administrators and students, while also (hopefully) contributing to less paper waste!

App name origin: *“Flier” is an acceptable spelling of flyer, which both mean: a small piece of paper containing an advertisement or information that is handed out or posted in public. Flier can also refer to someone or something that flies. We’d like to see all organizations thrive and reach new heights- fly through the clutter. Thus, we adopt the name “Flier.”*

# How to Contribute

See [CONTRIBUTING.md](CONTRIBUTING.md) for details on contribution conventions and guidelines.

# Building & Testing

## Front-end

```bash
cd front-end
npm install
npm run dev       # starts Vite; defaults to http://localhost:5173
npm run build     # production build
npm run lint      # ESLint
```

Vite proxies `/api` and `/static` to `http://localhost:3000` by default. Set `VITE_BACKEND_URL` in `front-end/.env.development` if the back end uses a different local URL.

## Back-end

Create `back-end/.env` from [`back-end/.env.example`](back-end/.env.example), set `MONGODB_URI` and `JWT_SECRET`, then run:

```bash
cd back-end
npm install
npm run dev      # runs the server on http://localhost:3000 and restarts on changes
npm start        # starts the server without watching for changes
npm test         # runs the mocha + chai unit tests
npm run lint      # ESLint
npm run coverage # runs the tests and prints a c8 coverage report
```

Start the front end and back end in separate terminals. Never commit `.env` or put secrets in the repository. The back end requires MongoDB and a JWT secret; Cloudinary is optional for persistent image storage.

## Live Deployment
- **Live App:** http://161.35.140.165/

### Image uploads

Flyer, logo, and avatar images are uploaded with `POST /api/uploads` as `multipart/form-data`, with the file in a field named `image`. JPEG, PNG, GIF, and WebP images up to 10 MB are accepted.

When `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` are set in `back-end/.env`, files are stored in Cloudinary and the response `url` is a CDN link. Without those vars, uploads fall back to local disk (`/static/uploads/...`) for offline development only.

```
curl -H "Authorization: Bearer <token>" -F "image=@poster.png" http://localhost:3000/api/uploads
```

Other routes can accept an image the same way with `upload.single("image")` and `persistUploadedImage` from `back-end/middleware/upload.js`.


# Additional Information

* [Original Project Proposal Writeup](https://github.com/dansyong/project-proposal)
