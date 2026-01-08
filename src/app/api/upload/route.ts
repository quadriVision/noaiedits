import { writeFile, appendFile, readFile, unlink } from "node:fs/promises";
import { spawn } from 'child_process';
import { queueTask, taskResults } from '@/app/processing';
import path from 'path';
import os from 'os';
import { randomInt } from "node:crypto";
import { realpathSync } from "node:fs";
import { incrementImagesConverted } from "@/app/stats/route";

async function getDimensions(inputPath: string): Promise<{ width: number, height: number }> {
    return new Promise((resolve, reject) => {
        const ffprobe = spawn('ffprobe', [
            '-v', 'error', // hide everything but errors
            '-show_entries', 'stream=width,height', // only show width and height
            '-of', 'csv=s=x:p=0', // output format : (width)x(height)
            inputPath
        ]);

        let stdout = '';
        let stderr = '';

        ffprobe.stdout.on('data', (data) => stdout += data.toString());
        ffprobe.stderr.on('data', (data) => stderr += data.toString());

        ffprobe.on('close', (code) => {
            if (code === 0) {
                const parts = stdout.trim().split('x');
                if (parts.length === 2) {
                    const width = parseInt(parts[0], 10);
                    const height = parseInt(parts[1], 10);
                    if (!isNaN(width) && !isNaN(height)) {
                        resolve({ width, height });
                        return;
                    }
                }
                reject(new Error(`Invalid ffprobe output: ${stdout}`));
            } else {
                reject(new Error(`ffprobe failed: ${stderr}`));
            }
        });
        
        ffprobe.on('error', (err) => {
            reject(err);
        });
    });
}

async function conversionToGif(pngPath: string, outputPath: string, targetWidth: number, targetHeight: number): Promise<string> {
    console.log(`PNG PATH FOR GIF CONVERSION: ${pngPath}`);
    return new Promise(async (resolve, reject) => { const gifski = spawn('gifski', [
        '--ignore-deduplication',
        '--fps', '10',
        '--width', targetWidth.toString(),
        '--height', targetHeight.toString(),
        '--output', outputPath,
        pngPath,
        pngPath
    ]);

    let gifskiStderr = '';
    gifski.stderr.on('data', (data) => gifskiStderr += data.toString());

    gifski.on('error', async (err) => {
        console.error("Gifski spawn error:", err);
        try {
            await unlink(pngPath);
        } catch (e) {
            console.error("Failed to delete temp png", e);
        }
        reject("FAILED");
    });

    gifski.on('close', async (gifskiCode) => {
        if (gifskiCode === 0) {
            try {
                await unlink(pngPath);
            } catch (e) {
                console.error("Failed to delete temp png", e);
            }
            incrementImagesConverted();
            resolve(`READY|${pngPath}|${outputPath}`);
        } else {
            const logPath = path.join(process.cwd(), 'conversion_error.log');
            const logMessage = `[${new Date().toISOString()}] Error converting ${pngPath} to GIF.\nGifski stderr: ${gifskiStderr}\nFFmpeg stderr: NONE\n\n`;
            try {
                await appendFile(logPath, logMessage);
            } catch (e) {
                console.error("Failed to write to log file", e);
            }
            console.log(`Gifski stderr: ${gifskiStderr}`);
            reject("FAILED");
        }
    })});
}

async function convertToGif(inputPath: string, outputPath: string): Promise<string> {
    try {
        try {
            var { width, height } = await getDimensions(inputPath);
        }catch {
            console.warn("FFprobe failed to get dimensions, defaulting to 1280x1080");
            var width = 1280;
            var height = 1080;
        }
        
        let targetWidth = width;
        let targetHeight = height;
        
        // maximum GIF resolution allowed on twitter
        const MAX_WIDTH_LANDSCAPE = 1280;
        const MAX_HEIGHT_LANDSCAPE = 1080;
        
        let maxWidth, maxHeight;
        if (width >= height) {
            maxWidth = MAX_WIDTH_LANDSCAPE;
            maxHeight = MAX_HEIGHT_LANDSCAPE;
        } else {
            maxWidth = MAX_HEIGHT_LANDSCAPE;
            maxHeight = MAX_WIDTH_LANDSCAPE;
        }

        if (targetWidth > maxWidth || targetHeight > maxHeight) {
            const ratio = Math.min(maxWidth / targetWidth, maxHeight / targetHeight);
            targetWidth = Math.round(targetWidth * ratio);
            targetHeight = Math.round(targetHeight * ratio);
            // Ensure even dimensions
            targetWidth = Math.floor(targetWidth / 2) * 2;
            targetHeight = Math.floor(targetHeight / 2) * 2;
        }

        const numFrames = 30; 

        return new Promise(async (resolve, reject) => {
            if(path.parse(inputPath).ext.toLocaleLowerCase() !== ".png") {
                // gifski throws an error for jpg/jpeg files (not sure about webp), so we first convert to png
                var pngPath = path.join(path.dirname(inputPath), path.parse(inputPath).name + ".png");
                const ffmpeg = spawn('ffmpeg', [
                    '-y',
                    '-i', inputPath,
                    pngPath
                ]);
                
                let ffmpegStderr = '';
                ffmpeg.stderr.on('data', (data) => ffmpegStderr += data.toString());

                ffmpeg.on('error', (err) => {
                    console.error("FFmpeg spawn error:", err);
                    reject("FAILED");
                });

                ffmpeg.on('close', async (code) => {
                    await unlink(inputPath);
                    if (code !== 0) {
                        console.error(`FFmpeg exited with code ${code}`);
                        console.error(`FFmpeg stderr: ${ffmpegStderr}`);
                        reject("FAILED");
                        return;
                    }
                    conversionToGif(pngPath, outputPath, targetWidth, targetHeight)
                    .then(result => resolve(result))
                    .catch(err => reject(err));
                });
                
            }else {
                conversionToGif(inputPath, outputPath, targetWidth, targetHeight)
                .then(result => resolve(result))
                .catch(err => reject(err));
            }

            
        });

    } catch (error: any) {
        const logPath = path.join(process.cwd(), 'conversion_error.log');
        const logMessage = `[${new Date().toISOString()}] Error in convertToGif setup for ${inputPath}:\n${error.message}\n\n`;
        try {
            await appendFile(logPath, logMessage);
        } catch (e) {
             console.error("Failed to write to log file", e);
        }
        throw error;
    }
}

export async function GET(req: Request) {
    // get id from query params
    const url = new URL(req.url);
    const idParam = url.searchParams.get("id");
    if (!idParam) {
        return new Response("No id provided", { status: 400 });
    }
    const id = parseInt(idParam, 10);
    if (isNaN(id)) {
        return new Response("Invalid id", { status: 400 });
    }
    let result = taskResults.get(id);
    console.log(`RESULTTTTTTTT : `, result);
    if(!result) {
        return new Response("No task found for this id", { status: 404 });
    }
    if (result.startsWith("READY")) {
        const [, tempInputPath, tempOutputPath] = result.split("|");
        const gifBuffer = await readFile(tempOutputPath);
    
        // Cleanup
        try {
            await unlink(tempOutputPath);
        } catch (e) {
            console.error("Error cleaning up temp files :", e);
        }

        return new Response(gifBuffer, {
            status: 200,
            headers: {
                "Content-Type": "image/gif",
                "Content-Disposition": `attachment; filename="converted_${path.basename(tempOutputPath)}"`
            }
        });
    }else {
        return new Response(result, { status: 200 });
    }
    
}

export async function POST(req: Request) {
    const formData = await req.formData();
    const file = formData.get("file") as File;
    if (!file) {
        return new Response("No file uploaded", { status: 400 });
    }
    const array_of_allowed_files = ['png', 'jpeg', 'jpg', 'webp'];
    const file_extension = (file.name).split('.').pop() || "";
    if (!array_of_allowed_files.includes(file_extension.toLowerCase())) {
        return new Response(
            JSON.stringify({ error: "File type not allowed." }),
            {
                status: 400,
                headers: { "Content-Type": "application/json" }
            }
        );
    }
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const tempDir = os.tmpdir();
    const tempInputPath = path.join(tempDir, `input_${Date.now()}_${path.basename(file.name)}`);
    const tempOutputPath = path.join(tempDir, `output_${Date.now()}_quadvision_eu.gif`);

    try {
        await writeFile(tempInputPath, buffer);
        let task_id = randomInt(1, 1e9);
        queueTask(task_id, tempInputPath, tempOutputPath, () => convertToGif(tempInputPath, tempOutputPath));
        return new Response(task_id.toString(), { status: 200 });
    } catch (error) {
        console.error("Conversion error:", error);
        return new Response("Error during file conversion", { status: 500 });
    }
}