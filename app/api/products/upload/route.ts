import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase-server';
import { getAuthenticatedSession } from '@/lib/server-auth';

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];
const ALLOWED_TYPES = [...ALLOWED_IMAGE_TYPES, ...ALLOWED_VIDEO_TYPES];

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_VIDEO_BYTES = 25 * 1024 * 1024; // 25 MB
const BUCKET_NAME = 'product-images';

const SAFE_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
};

export async function POST(request: NextRequest) {
  try {
    const session = await getAuthenticatedSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized. Please log in.' }, { status: 401 });
    }

    if (session.role !== 'wholesaler' && session.role !== 'founder') {
      return NextResponse.json(
        { error: 'Only wholesalers or founders can upload product media.' },
        { status: 403 }
      );
    }

    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No media file provided.' }, { status: 400 });
    }

    const mime = (file.type || '').toLowerCase();
    if (!ALLOWED_TYPES.includes(mime)) {
      return NextResponse.json(
        { error: 'Unsupported format. Upload JPG, PNG, WebP, GIF images or MP4, WebM, MOV videos.' },
        { status: 400 }
      );
    }

    const isVideo = ALLOWED_VIDEO_TYPES.includes(mime);
    const maxBytes = isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;

    if (file.size <= 0) {
      return NextResponse.json({ error: 'Uploaded file appears to be empty.' }, { status: 400 });
    }

    if (file.size > maxBytes) {
      return NextResponse.json(
        {
          error: isVideo
            ? 'Video is too large. Maximum allowed size is 25 MB.'
            : 'Image is too large. Maximum allowed size is 5 MB.',
        },
        { status: 400 }
      );
    }

    const admin = createServiceClient();

    // Ensure bucket exists and allows both images and videos up to 25 MB
    const { data: buckets } = await admin.storage.listBuckets();
    const exists = buckets?.some((b) => b.name === BUCKET_NAME);
    if (!exists) {
      await admin.storage.createBucket(BUCKET_NAME, {
        public: true,
        fileSizeLimit: MAX_VIDEO_BYTES,
        allowedMimeTypes: ALLOWED_TYPES,
      });
    } else {
      await admin.storage
        .updateBucket(BUCKET_NAME, {
          public: true,
          fileSizeLimit: MAX_VIDEO_BYTES,
          allowedMimeTypes: ALLOWED_TYPES,
        })
        .catch(() => {});
    }

    const ext = SAFE_EXTENSIONS[mime] || (isVideo ? 'mp4' : 'jpg');
    const folder = isVideo ? 'videos' : 'images';
    const fileName = `${session.userId}/${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const { data: uploadData, error: uploadError } = await admin.storage
      .from(BUCKET_NAME)
      .upload(fileName, buffer, {
        contentType: mime,
        cacheControl: '3600',
        upsert: false,
      });

    if (uploadError) {
      console.error('[product-upload] Storage upload error:', uploadError);
      return NextResponse.json(
        { error: uploadError.message || 'Failed to upload media to storage.' },
        { status: 500 }
      );
    }

    const { data: urlData } = admin.storage.from(BUCKET_NAME).getPublicUrl(uploadData.path);

    return NextResponse.json({
      success: true,
      url: urlData.publicUrl,
      path: uploadData.path,
      media_type: isVideo ? 'video' : 'image',
      mime_type: mime,
      file_size: file.size,
    });
  } catch (error: any) {
    console.error('[product-upload] Unexpected error:', error);
    return NextResponse.json(
      { error: error?.message || 'Internal server error during media upload.' },
      { status: 500 }
    );
  }
}
