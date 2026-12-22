import mongoose, { Schema, type Model, type Types } from 'mongoose';

export interface IMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

/** One AI tutor conversation. Only its owner (`userId`) may read or extend it. */
export interface IChat {
  userId: Types.ObjectId;
  /** Course the conversation started on, if any. */
  courseId?: Types.ObjectId;
  title?: string;
  messages: IMessage[];
  lastUpdated: Date;
  isActive: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

const messageSchema = new Schema<IMessage>({
  role: { type: String, enum: ['user', 'assistant'], required: true },
  content: { type: String, required: true },
  timestamp: { type: Date, default: Date.now },
});

const chatSchema = new Schema<IChat>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    courseId: { type: Schema.Types.ObjectId, ref: 'Course' },
    title: { type: String, maxlength: 120 },
    messages: [messageSchema],
    lastUpdated: { type: Date, default: Date.now },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

chatSchema.index({ userId: 1, lastUpdated: -1 });
chatSchema.index({ userId: 1, courseId: 1, isActive: 1 });

const Chat: Model<IChat> = (mongoose.models.Chat as Model<IChat> | undefined) ?? mongoose.model<IChat>('Chat', chatSchema);

export default Chat;
