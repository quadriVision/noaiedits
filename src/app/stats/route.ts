export const IMAGES_CONVERTED = 0;
export function incrementImagesConverted() {
  (global as any).IMAGES_CONVERTED = ((global as any).IMAGES_CONVERTED || 0) + 1;
}

export async function GET() {
    return new Response(JSON.stringify({
        imagesConverted: (global as any).IMAGES_CONVERTED || 0
    }), { status: 200 });
}