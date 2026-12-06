const mockSend = jest.fn();
const mockSQSClient = jest.fn().mockImplementation(() => {
  return {
    send : mockSend
  }
})

const mockSendMessageCommand = jest.fn()

jest.mock("@aws-sdk/client-sqs", () => {
  return {
    SQSClient: mockSQSClient,
    SendMessageCommand: mockSendMessageCommand,
  };
});

/** @global addEventListener jest.Mock **/
global.addEventListener = jest.fn();
global.AwsRegion = 'test-region'
global.AwsAccessKeyId = 'test-access-key-id'
global.AwsSecretAccessKey = 'test-secret-key'
global.AwsSqsQueueUrl = "https://aws-sqs-queue-url/"

global.Response = jest.fn().mockImplementation(() => {

})

require('../worker/index')
const { SendMessageCommand } = require("@aws-sdk/client-sqs");

expect(addEventListener.mock?.lastCall[0]).toBe('fetch');
expect(typeof addEventListener.mock?.lastCall[1]).toBe("function")

const fetchEventListener = addEventListener.mock?.lastCall[1]
const actualSQSClientConfig = mockSQSClient.mock.lastCall ? mockSQSClient.mock.lastCall[0] : undefined

const expectedHeaders = {
  "Allow": "HEAD,POST,OPTIONS",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "HEAD,POST,OPTIONS",
  "Access-Control-Allow-Headers": "content-type,x-has-changes",
  "Access-Control-Max-Age": "86400",
}

test('SQS_Client_construct', async () => {
  addEventListener.mockClear();

  expect(typeof actualSQSClientConfig).toBe('object')
  expect(actualSQSClientConfig).not.toBeNull()

  const actualConfig = actualSQSClientConfig || {}
  expect(actualConfig.region).toBe(AwsRegion)
  expect(actualConfig.credentialDefaultProvider).toBeInstanceOf(Function)

  const actualCredentials = actualConfig.credentialDefaultProvider();
  expect(typeof actualCredentials).toBe('object')
  expect(actualCredentials.accessKeyId).toBe(AwsAccessKeyId)
  expect(actualCredentials.secretAccessKey).toBe(AwsSecretAccessKey)
})


const doRequest = async function(request) {
  Response.mockClear()

  const event = {
    request: request,
    respondWith: jest.fn(),
    waitUntil: jest.fn(),
  }

  await fetchEventListener(event)

  if (event.waitUntil.mock.lastCall) {
    await event.waitUntil.mock.lastCall[0]
  }

  expect(Response.mock.instances).toHaveLength(1)
  expect(Response.mock.calls).toHaveLength(1)

  expect(Response.mock.lastCall[0]).toBe(null)
  expect(typeof Response.mock.lastCall[1]).toBe("object")
  expect(Response.mock.lastCall[1].headers).toStrictEqual(expectedHeaders)
}

test('addEventListener_HEAD_Request', async () => {
  const request = {
    method: "HEAD",
    url: "http://localhost/",
    headers: {}
  };
  await doRequest(request)
})

test('addEventListener_POST_empty_Request', async () => {
  const request = {
    method: "POST",
    url: "http://localhost/",
    headers: {},
    json: jest.fn().mockResolvedValue({}),
  };
  await doRequest(request)
})


const currentTimestampInSeconds = 123999

const form = {
  "hlf":"0",
  "prt":"188619",
  "prti":"999999",
  "action":"",
  "n":"4",
  "sesID":"99FED80A-2E33-40CB-9CEF-01E25B5AA66B",
  "d1":"09.09.2022",
  "course":"3",
  "m":"-1",
  "d2":"18.12.2022",
  "st110043_2-999999":"",
  "st110044_1-999999":"-11",
  "st110052_1-999999":"",
  "st110052_2-999999":"",
  "st118503_1-999999":"",
  "st110054_1-999999":"нб/нп",
  "st110054_2-999999":"",
  "st110059_2-999999":"",
  "AddEstim":"0",
};

/**
 * Posts {hasChanges, form} plus `extraPayload` and asserts the common fields of the SQS message.
 * @return {Promise<Object>} the SQS message body
 */
const sendAndAssertRequestResponse = async function(expectHasChanges, extraPayload) {
  Date.now = jest.fn(() => currentTimestampInSeconds * 1E3)
  mockSend.mockClear()
  mockSendMessageCommand.mockClear()

  const headers = {
    "Cf-Connecting-Ip": "127.10.10.10",
    "Referer": "http://dekanat/index.html",
  }
  headers.get = (key) => headers[key]

  const request = {
    method: "POST",
    url: "http://localhost/",
    headers: headers,
    json: jest.fn().mockResolvedValue(Object.assign({
      hasChanges: expectHasChanges,
      form: form,
    }, extraPayload)),
  };
  await doRequest(request)

  // assert that `send` was called on client with instance of SendCommand
  expect(mockSend.mock.calls).toHaveLength(1)
  expect(mockSend.mock.lastCall[0]).toStrictEqual(mockSendMessageCommand.mock.instances[0])

  // assert tha expected payoload used to create SendCommand
  expect(mockSendMessageCommand.mock.calls).toHaveLength(1)
  expect(typeof mockSendMessageCommand.mock.lastCall[0]).toBe('object')

  const sendMessageCommandConfig = mockSendMessageCommand.mock.lastCall[0] || {}
  expect(sendMessageCommandConfig.QueueUrl).toBe(AwsSqsQueueUrl)

  const actualMessageBody = JSON.parse(sendMessageCommandConfig.MessageBody)

  expect(typeof actualMessageBody).toBe('object')
  expect(actualMessageBody.formHasChanges).toBe(expectHasChanges)
  expect(actualMessageBody.form).toStrictEqual(form)
  expect(actualMessageBody.ip).toBe(headers['Cf-Connecting-Ip'])
  expect(actualMessageBody.referer).toBe(headers['Referer'])
  expect(actualMessageBody.timestamp).toBe(currentTimestampInSeconds)

  return actualMessageBody
}

test('addEventListener_POST_with_payload_Request', async () => {
  for (const expectHasChanges of [true, false]) {
    const actualMessageBody = await sendAndAssertRequestResponse(expectHasChanges)
    expect(actualMessageBody).not.toHaveProperty('formPreviousValues')
  }
})

test('addEventListener_POST_with_previous_values_Request', async () => {
  const previousValues = {
    "st110043_2-999999": "5",
    "st110044_1-999999": "",
  }

  const actualMessageBody = await sendAndAssertRequestResponse(true, {previousValues: previousValues})
  expect(actualMessageBody.formPreviousValues).toStrictEqual(previousValues)
  expect(Object.keys(actualMessageBody).sort()).toStrictEqual(
    ['form', 'formHasChanges', 'formPreviousValues', 'ip', 'referer', 'timestamp']
  )
})

test('addEventListener_POST_with_empty_previous_values_Request', async () => {
  const actualMessageBody = await sendAndAssertRequestResponse(false, {previousValues: {}})
  expect(actualMessageBody.formPreviousValues).toStrictEqual({})
})

test.each([
  ['a number', 4],
  ['null', null],
  ['a boolean', true],
  ['an array', ["3"]],
  ['an object', {"value": "нб/нп"}],
])('addEventListener_POST_with_previous_value_as_%s_Request', async (_, value) => {
  // one value that is not a string makes the whole hint unknown, as the consumer reads it
  const actualMessageBody = await sendAndAssertRequestResponse(true, {
    previousValues: {
      "st110043_2-999999": "5",
      "st110044_1-999999": value,
      "st110054_2-999999": "",
    },
  })
  expect(actualMessageBody).not.toHaveProperty('formPreviousValues')
})

test.each([
  ['null', null],
  ['an array', [["st110043_2-999999", "5"]]],
  ['a string', '{"st110043_2-999999":"5"}'],
  ['a number', 1],
  ['false', false],
])('addEventListener_POST_with_previous_values_as_%s_Request', async (_, previousValues) => {
  const actualMessageBody = await sendAndAssertRequestResponse(true, {previousValues: previousValues})
  expect(actualMessageBody).not.toHaveProperty('formPreviousValues')
})
