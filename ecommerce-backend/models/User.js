const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
    {
        name: { type: String, required: true, trim: true, maxlength: 100 },
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
            maxlength: 254,
        },
        password: { type: String, required: true, select: false },
        role: { type: String, enum: ['customer', 'admin'], default: 'customer' },

        emailVerified: { type: Boolean, default: false },
        verifyCodeHash: { type: String, select: false },
        verifyCodeExpires: { type: Date, select: false },
        verifyAttempts: { type: Number, default: 0, select: false },
        verifyLastSent: { type: Date, select: false },

        resetCodeHash: { type: String, select: false },
        resetCodeExpires: { type: Date, select: false },
        resetAttempts: { type: Number, default: 0, select: false },
        resetLastSent: { type: Date, select: false },
    },
    { timestamps: true }
);

userSchema.set('toJSON', {
    versionKey: false,
    transform: (doc, ret) => {
        ret.id = ret._id;
        delete ret._id;
        delete ret.password;
        delete ret.verifyCodeHash;
        delete ret.verifyCodeExpires;
        delete ret.verifyAttempts;
        delete ret.verifyLastSent;
        delete ret.resetCodeHash;
        delete ret.resetCodeExpires;
        delete ret.resetAttempts;
        delete ret.resetLastSent;
    },
});

module.exports = mongoose.model('User', userSchema);