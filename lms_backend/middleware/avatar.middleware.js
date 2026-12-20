const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { resolveAny } = require('dns');

const dir = path.join(__dirname, '..', 'uploads', 'avatar');
fs.mkdirSync(dir, {recursive: true});

const ALLOWED = {'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp'};

const upload = multer({
    storage: multer.diskStorage({
        destination: dir, filename: (req, file, cb) => cb(null, `${req.user.id}-${Date.now()}${ALLOWED[file.mimetype]}`)
    }),
    limits: {fileSize: 2 * 1024 * 1024},
    fileFilter: (req, file, cb) => ALLOWED[file.mimetype] ? cb(null, true) : cb(new Error('Only JPG, PNG or WebP images are allowed'))
}).single('avatar');

module.exports = (req, res, next) => {
    upload(req, res, (err) => {
        if (err) {
            const msg = err.code === 'LIMIT_FILE_SIZE' ? 'Image must be 2MB or smaller': err.message;
            return res.status(400).json({error: msg});
        }
        next();
    });
};