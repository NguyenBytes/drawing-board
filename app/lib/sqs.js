import { SendMessageCommand, SQSClient } from "@aws-sdk/client-sqs";


let client;

export class QueueEnqueueError extends Error {
  constructor(message, cause) {
    super(message);
    this.name = "QueueEnqueueError";
    this.cause = cause;
  }
}

function getClient() {
  if (!client) {
    const config = {
      region: process.env.AWS_REGION || process.env.aws_region || "us-west-2",
    };

    client = new SQSClient(config);
  }

  return client;
}

export async function enqueueCoordinateRequest(method, data) {
  if (!process.env.QUEUE_URL) {
    return [null, new QueueEnqueueError("QUEUE_URL must be configured")];
  }

  try {
    const command = new SendMessageCommand({
      QueueUrl: process.env.QUEUE_URL,
      MessageBody: JSON.stringify({
        method,
        body: {
          data,
        },
      }),
    });

    return [await getClient().send(command), null];
  } catch (error) {
    return [null, new QueueEnqueueError("Failed to enqueue coordinate request", error)];
  }
}
