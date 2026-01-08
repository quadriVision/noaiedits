import pLimit from 'p-limit';

export const queue = pLimit(15); // Process 15 at a time
export const taskResults: Map<number, string> = new Map();

export async function queueTask(id: number, inputPath: string, outputPath: string ,processFn: (inputPath: string, outputPath: string) => Promise<string>) {
    taskResults.delete(id);
    taskResults.set(id, "IN QUEUE");
    // Add the task to the queue and store the promise
    const promise = queue(async () => {
        try {
            taskResults.set(id, "PROCESSING");
            return await processFn(inputPath, outputPath);
        } catch (error) {
            console.error(`Task ${id} failed`, error);
            return "FAILED";
        }
    });

    taskResults.set(id, await promise);
    return promise;
}