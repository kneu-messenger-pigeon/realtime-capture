const eventEndpoint = "https://{WORKER_HOST}/";

const readFile = require('fs/promises').readFile;
require('jest-fetch-mock').enableMocks();

/* mock MutationObserver */
const GetMutationObserverMock = function () {
   function MutationObserverMock (callback) {
        MutationObserverMock.lastInstance = this;
        this.callback = callback;
    }

    MutationObserverMock.prototype.observe = (target) => {
        MutationObserverMock.lastTarget = target;
    }
    MutationObserverMock.prototype.disconnect = () => {}

    return MutationObserverMock;
}

/* body of the last event posted to the endpoint */
const lastPostedEvent = function () {
    expect(fetch.mock.lastCall[1].method).toBe("POST");
    return JSON.parse(fetch.mock.lastCall[1].body);
}

/* load the score journal page and connect lib */
const setupEditScoresPage = async function () {
    document.body.innerHTML = await readFile(__dirname +  "/html/edit-scores.html", {encoding:'utf8'});
    document.body.querySelector('form').submit = () => {}

    fetch.mockResponse(null);
    document.addEventListener = jest.fn()
    window.$ = global.$ = window.jQuery = global.jQuery = require('jquery')
    require("../src/capture.js");
    fetch.mockClear();
}


/* end mock of MutationObserver */
test('Edit scores', async () => {
    let expectedForm = {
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
        "st110030_1-999999":"",
        "st110030_2-999999":"",
        "st118514_1-999999":"",
        "st118514_2-999999":"",
        "st110033_1-999999":"",
        "st110033_2-999999":"",
        "st110034_1-999999":"",
        "st110034_2-999999":"",
        "st110035_1-999999":"",
        "st110035_2-999999":"",
        "st110036_1-999999":"",
        "st110036_2-999999":"",
        "st110037_1-999999":"",
        "st110037_2-999999":"",
        "st110038_1-999999":"",
        "st110038_2-999999":"",
        "st110039_1-999999":"",
        "st110039_2-999999":"",
        "st110040_1-999999":"",
        "st110040_2-999999":"",
        "st110041_1-999999":"",
        "st110041_2-999999":"",
        "st110042_1-999999":"",
        "st110042_2-999999":"",
        "st110043_1-999999":"",
        "st110043_2-999999":"",
        "st110044_1-999999":"-11",
        "st110044_2-999999":"",
        "st110046_1-999999":"",
        "st110046_2-999999":"",
        "st110047_1-999999":"",
        "st110047_2-999999":"",
        "st110048_1-999999":"",
        "st110048_2-999999":"",
        "st110050_1-999999":"",
        "st110050_2-999999":"",
        "st110051_1-999999":"",
        "st110051_2-999999":"",
        "st110052_1-999999":"",
        "st110052_2-999999":"",
        "st118503_1-999999":"",
        "st118503_2-999999":"",
        "st110053_1-999999":"",
        "st110053_2-999999":"",
        "st118578_1-999999":"",
        "st118578_2-999999":"",
        "st110054_1-999999":"нб/нп",
        "st110054_2-999999":"",
        "st110055_1-999999":"",
        "st110055_2-999999":"",
        "st110056_1-999999":"",
        "st110056_2-999999":"",
        "st110057_1-999999":"",
        "st110057_2-999999":"",
        "st110058_1-999999":"",
        "st110058_2-999999":"",
        "st110682_1-999999":"",
        "st110682_2-999999":"",
        "st110059_1-999999":"",
        "st110059_2-999999":"",
        "AddEstim":"0",
    };

    // nothing changed: the hidden "AddEstim" ("" -> "0", set by the button's onclick) is not a change
    let expectedPost = {
        hasChanges: false,
        form: expectedForm,
        previousValues: {},
    }

    // base HTML of page
    document.body.innerHTML = await readFile(__dirname +  "/html/edit-scores.html", {encoding:'utf8'});
    document.body.querySelector('form').submit = () => {}

    // connect lib
    fetch.mockResponse(null);
    document.addEventListener = jest.fn()
    window.$ = global.$ = window.jQuery = global.jQuery = require('jquery')
    require("../src/capture.js");

    expect(fetch).toHaveBeenLastCalledWith(eventEndpoint, {
        method: "HEAD",
        cache: "no-cache",
        credentials: "omit",
        mode: "no-cors",
    });

    // emulate click on button and check that Lib send event to endpoint
    document.querySelector('[type=submit]').dispatchEvent(new MouseEvent('click'));

    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch).toHaveBeenLastCalledWith(eventEndpoint, {
        method: "POST",
        body: JSON.stringify(expectedPost),
        headers: {
            "Content-Type": "application/json",
        },
        cache: "no-cache",
        credentials: "omit",
        keepalive: true,
        mode: "no-cors",
    });

    // emulate change of input and check that Lib send event to endpoint
    fetch.mockClear();

    const setInput = function (name, value) {
        expectedForm[name] = value;
        document.querySelector('[name="' + name + '"]').value = value;
    }

    // a score is set, a score is changed, a score is cleared
    setInput("st110030_2-999999", "3");
    setInput("st110044_1-999999", "5");
    setInput("st110054_1-999999", "");
    // a score is changed and then changed back to its initial value
    setInput("st110030_1-999999", "4");
    setInput("st110030_1-999999", "");
    // a hidden input is changed
    setInput("d2", "19.12.2022");

    expectedPost.hasChanges = true;
    // only the changed visible fields, with the values they had when the form was set up, in form order
    expectedPost.previousValues = {
        "st110030_2-999999": "",
        "st110044_1-999999": "-11",
        "st110054_1-999999": "нб/нп",
    };


    // emulate click on button and check that Lib send event to endpoint
    document.querySelector('[type=submit]').dispatchEvent(new MouseEvent('click'));

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenLastCalledWith(eventEndpoint, {
        method: "POST",
        body: JSON.stringify(expectedPost),
        headers: {
            "Content-Type": "application/json",
        },
        cache: "no-cache",
        credentials: "omit",
        keepalive: true,
        mode: "no-cors",
    });
    expect(lastPostedEvent().previousValues).toStrictEqual(expectedPost.previousValues);
});

test('Edit scores: a field missing from the initial form data had ""', async () => {
    await setupEditScoresPage();

    // an input added after the form was set up
    let addedInput = document.createElement('input');
    addedInput.type = 'text';
    addedInput.name = 'st110099_1-999999';
    addedInput.value = '5';
    document.querySelector('#reg').appendChild(addedInput);

    document.querySelector('[type=submit]').dispatchEvent(new MouseEvent('click'));

    expect(fetch).toHaveBeenCalledTimes(1);
    let postedEvent = lastPostedEvent();
    expect(postedEvent.hasChanges).toBe(true);
    expect(postedEvent.form['st110099_1-999999']).toBe('5');
    expect(postedEvent.previousValues).toStrictEqual({
        'st110099_1-999999': '',
    });
});

test('Edit scores: a field missing from the initial form data and still empty did not change', async () => {
    await setupEditScoresPage();

    // an input added after the form was set up, left empty
    let addedInput = document.createElement('input');
    addedInput.type = 'text';
    addedInput.name = 'st110099_2-999999';
    addedInput.value = '';
    document.querySelector('#reg').appendChild(addedInput);

    document.querySelector('[type=submit]').dispatchEvent(new MouseEvent('click'));

    expect(fetch).toHaveBeenCalledTimes(1);
    let postedEvent = lastPostedEvent();
    // hasChanges keeps its rule: the form differs from the one set up
    expect(postedEvent.hasChanges).toBe(true);
    expect(postedEvent.previousValues).toStrictEqual({});
});

test('Edit scores: no previousValues without initial form data', async () => {
    await setupEditScoresPage();

    // the form was not captured when it was set up: nothing is known about what changed
    delete document.querySelector('#reg')['__initialFormData__'];

    document.querySelector('[type=submit]').dispatchEvent(new MouseEvent('click'));

    expect(fetch).toHaveBeenCalledTimes(1);
    let postedEvent = lastPostedEvent();
    expect(postedEvent.hasChanges).toBe(true);
    expect(postedEvent.form['st110044_1-999999']).toBe('-11');
    expect(postedEvent).not.toHaveProperty('previousValues');
});


/* end mock of MutationObserver */
test('Create lesson', async () => {
    let expectedForm = {
        "hlf":"0",
        "prt":"193000",
        "prti":"0",
        "teacher":"9999",
        "action":"insert",
        "n":"10",
        "sesID":"00AB0000-0000-0000-0000-000CD0000AA0",
        "m":"-1",
        "date_z":"23.12.2022",
        "tzn":"1",
        "result":"3",
        "grade":""
    };

    let expectedPost = {
        hasChanges: false,
        form: expectedForm,
        previousValues: {},
    }

    // base HTML of page
    document.body.innerHTML = await readFile(__dirname +  "/html/create-lesson-form.html", {encoding:'utf8'});
    document.body.querySelector('form').submit = () => {}

    // connect lib
    fetch.mockResponse(null);
    document.addEventListener = jest.fn()
    window.$ = window.jQuery = global.$ = require('jquery')
    require(__dirname + "/html/lesson-form.js");
    require("../src/capture.js");

    window.dispatchEvent(new PageTransitionEvent('pageshow', {
        persisted: true,
    }))

    expect(fetch).toHaveBeenLastCalledWith(eventEndpoint, {
        method: "HEAD",
        cache: "no-cache",
        credentials: "omit",
        mode: "no-cors",
    });

    // emulate click on button and check that Lib send event to endpoint
    let buttons = document.querySelectorAll('button');
    let button = buttons[buttons.length - 2];
    button.dispatchEvent(new MouseEvent('click'));

    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch).toHaveBeenLastCalledWith(eventEndpoint, {
        method: "POST",
        body: JSON.stringify(expectedPost),
        headers: {
            "Content-Type": "application/json",
        },
        cache: "no-cache",
        credentials: "omit",
        keepalive: true,
        mode: "no-cors",
    });
});

/* end mock of MutationObserver */
test('Edit lesson', async () => {
    let expectedForm = {
        "hlf":"0",
        "prt":"193000",
        "prti":"999999",
        "teacher":"9999",
        "action":"edit",
        "n":"10",
        "sesID":"00AB0000-0000-0000-0000-000CD0000AA0",
        "m":"-1",
        "date_z":"12.12.2022",
        "tzn":"1",
        "result":"",
        "grade":"2"
    };

    let expectedPost = {
        hasChanges: false,
        form: expectedForm,
        previousValues: {},
    }

    // base HTML of page
    document.body.innerHTML = await readFile(__dirname +  "/html/edit-lesson-form.html", {encoding:'utf8'});
    document.body.querySelector('form').submit = () => {}

    // connect lib
    fetch.mockResponse(null);
    document.addEventListener = jest.fn()
    window.$ = window.jQuery = global.$ = require('jquery')
    require(__dirname + "/html/lesson-form.js");
    require("../src/capture.js");

    expect(fetch).toHaveBeenLastCalledWith(eventEndpoint, {
        method: "HEAD",
        cache: "no-cache",
        credentials: "omit",
        mode: "no-cors",
    });

    // emulate click on button and check that Lib send event to endpoint
    let buttons = document.querySelectorAll('button');
    let button = buttons[buttons.length - 1];
    button.dispatchEvent(new MouseEvent('click'));

    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch).toHaveBeenLastCalledWith(eventEndpoint, {
        method: "POST",
        body: JSON.stringify(expectedPost),
        headers: {
            "Content-Type": "application/json",
        },
        cache: "no-cache",
        credentials: "omit",
        keepalive: true,
        mode: "no-cors",
    });
});

test('Delete lesson', async () => {
    let expectedForm = {
        "sesID":"00AB0000-0000-0000-0000-000CD0000AA0",
        "n":"11",
        "action":"delete",
        "prti":"999999",
        "prt":"193000",
        "d1":"",
        "d2":"",
        "m":"-1",
        "hlf":"0",
        "course":"undefined",
    };

    // the link has no initial form data: nothing is known about what changed, so no previousValues
    let expectedPost = {
        hasChanges: true,
        form: expectedForm,
    }

        // base HTML of page
    document.body.innerHTML = await readFile(__dirname +  "/html/delete-lesson-link.html", {encoding:'utf8'});

    // connect lib
    fetch.mockResponse(null);
    window.$ = require('jquery')
    window.MutationObserver = global.MutationObserver = GetMutationObserverMock()
    document.addEventListener = jest.fn()
    require("../src/capture.js");

    global.MutationObserver.lastInstance.callback([
        {
            type: "childList",
            target: global.MutationObserver.lastTarget,
            addedNodes: [global.MutationObserver.lastTarget.childNodes[0]],
            removedNodes: [],
        }
    ])

    expect(fetch).toHaveBeenLastCalledWith(eventEndpoint, {
        method: "HEAD",
        cache: "no-cache",
        credentials: "omit",
        mode: "no-cors",
    });

    global.confirm = function () {
        return true;
    }
    document.querySelector('#delzn').dispatchEvent(new MouseEvent('click'));

    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch).toHaveBeenLastCalledWith(eventEndpoint, {
        method: "POST",
        body: JSON.stringify(expectedPost),
        headers: {
            "Content-Type": "application/json",
        },
        cache: "no-cache",
        credentials: "omit",
        keepalive: true,
        mode: "no-cors",
    });
    expect(lastPostedEvent()).not.toHaveProperty('previousValues');
});


/* number of events posted to the endpoint since the last fetch.mockClear() */
const postedEventsCount = function () {
    return fetch.mock.calls.filter((call) => call[1].method === "POST").length;
}

/* stop the navigation of a plain submit, which jsdom does not implement; runs after the handlers of the lib */
const stopNavigation = function (form) {
    form.addEventListener('submit', (e) => e.preventDefault());
}

describe('Forms the consumer would drop and repeated posts', () => {
    // the next tests load capture.js without a form
    afterEach(() => {
        document.body.innerHTML = '';
    });

    test('Semester points: a form without a lesson is not sent', async () => {
        // the form of the semester grades of an exam: n=2, no prti, a plain submit button
        document.body.innerHTML = await readFile(__dirname +  "/html/semester-points-form.html", {encoding:'utf8'});

        fetch.mockResponse(null);
        document.addEventListener = jest.fn()
        window.$ = global.$ = window.jQuery = global.jQuery = require('jquery')
        require("../src/capture.js");
        fetch.mockClear();

        let form = document.querySelector('#reg');
        form.submit = () => {}
        stopNavigation(form);
        let inputs = document.querySelectorAll('[name^="st_"]');
        inputs[0].value = "90";

        // the click on the button submits the form: captureRegForm runs for the click, the submit event and jQuery's submit
        document.querySelector('[type=submit]').dispatchEvent(new MouseEvent('click'));
        // and for a submit by a script of the page
        window.jQuery(form).trigger('submit');

        expect(fetch).not.toHaveBeenCalled();
    });

    test('Edit scores: a plain submit is sent once', async () => {
        await setupEditScoresPage();

        // a submit button with no script of the page: the click submits the form
        let button = document.querySelector('[type=submit]');
        button.removeAttribute('onclick');
        stopNavigation(document.querySelector('#reg'));

        let dateNow = jest.spyOn(Date, 'now').mockReturnValue(1000000);
        try {
            button.dispatchEvent(new MouseEvent('click'));
            expect(postedEventsCount()).toBe(1);
            let firstPost = fetch.mock.lastCall[1].body;

            // the same save, posted again within 2 seconds: a second click
            dateNow.mockReturnValue(1000000 + 1999);
            button.dispatchEvent(new MouseEvent('click'));
            expect(postedEventsCount()).toBe(1);

            // after 2 seconds the same form is a new save
            dateNow.mockReturnValue(1000000 + 1999 + 2000);
            button.dispatchEvent(new MouseEvent('click'));
            expect(postedEventsCount()).toBe(2);
            expect(fetch.mock.lastCall[1].body).toBe(firstPost);

            // a form that changed is a new save at once
            document.querySelector('[name="st110030_2-999999"]').value = "3";
            button.dispatchEvent(new MouseEvent('click'));
            expect(postedEventsCount()).toBe(3);
            expect(lastPostedEvent().previousValues).toStrictEqual({"st110030_2-999999": ""});
        } finally {
            dateNow.mockRestore();
        }
    });
});



test('Load libs', async () => {
    delete window.FormData;
    delete window.URLSearchParams

    require("../src/capture.js");

    let scripts = document.head.querySelectorAll('script')
    let srcList = [];
    expect(scripts.length).toEqual(2);

    scripts.forEach((s) => srcList.push(s.getAttribute('src')))
    srcList.sort();

    expect(srcList).toEqual([
        'https://cdn.jsdelivr.net/npm/@ungap/url-search-params/min.js',
        'https://cdn.jsdelivr.net/npm/formdata-polyfill@4.0.10/formdata.min.js',
    ]);

    fetch.mockResponse(null);
    let documentAddEventListenerMock = jest.fn()
    document.addEventListener = documentAddEventListenerMock

    expect(scripts[0].dispatchEvent(new Event('load'))).toBeTruthy();
    expect(documentAddEventListenerMock).not.toHaveBeenCalled()

    expect(scripts[1].dispatchEvent(new Event('error'))).toBeTruthy();
    expect(documentAddEventListenerMock).toHaveBeenCalledTimes(1);
});
