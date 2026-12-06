import { SQSClient, SendMessageCommand } from "@aws-sdk/client-sqs";

const clientSqs = new SQSClient({
    region: AwsRegion,
    credentialDefaultProvider: myCredentialProvider
});

function myCredentialProvider() {
    return {
        // use wrangler secrets to provide these global variables
        accessKeyId: AwsAccessKeyId,
        secretAccessKey: AwsSecretAccessKey,
    }
}

/**
 * @param {Object} postData
 * @param {Headers} headers
 * @return {Promise}
 */
async function sendMessage(postData, headers) {
    if (!postData.form || !Object.keys(postData.form).length) {
        return Promise.resolve();
    }

    let eventData = {
        timestamp: Date.now() / 1E3 | 0,
        ip: headers.get("Cf-Connecting-Ip"),
        referer: headers.get("Referer"),
        formHasChanges: Boolean(postData.hasChanges),
        form: postData.form,
    }

    // A hint from the browser, and anyone can post here: pass it only when it is an object of strings.
    // The consumer reads anything else as not sent, and so does this: a part of it would claim that the rest did not change.
    let previousValues = postData.previousValues
    if (
        previousValues && typeof previousValues === 'object' && !Array.isArray(previousValues)
        && Object.values(previousValues).every((value) => typeof value === 'string')
    ) {
        eventData.formPreviousValues = previousValues
    }

    return clientSqs.send(new SendMessageCommand({
        // use wrangler secrets to provide this global variable
        QueueUrl: AwsSqsQueueUrl,
        MessageBody: JSON.stringify(eventData),
    }));
}

const corsHeaders = {
    "Allow": "HEAD,POST,OPTIONS",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "HEAD,POST,OPTIONS",
    "Access-Control-Allow-Headers": "content-type,x-has-changes",
    "Access-Control-Max-Age": "86400",
}

/**
 * @param {FetchEvent} event
 * @return {Promise<Response>}
 */
async function handleRequest (event) {
    if (event.request.method === 'POST') {
        let payload = await event.request.json()
        event.waitUntil(sendMessage(payload, event.request.headers))
    }

    return new Response(null, {
        headers: corsHeaders,
    })
}


addEventListener('fetch',   event => {
    event.respondWith(handleRequest(event))
})