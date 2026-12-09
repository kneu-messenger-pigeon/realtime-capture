(function() {
    const eventEndpoint = "https://{WORKER_HOST}/";
    const initialFromDataKey = '__initialFormData__'

    // The fields of the journal forms and of the delete-lesson link that the consumer requires
    // (isValidEventForm of pkg/dekanatevents): the form action, the lesson and the discipline.
    // Other forms with the id "reg", such as the semester grades of an exam (n=2, no lesson),
    // are not sent: the consumer could only drop them.
    const requiredFields = ['n', 'prti', 'prt']

    // A form submitted the plain way, by its submit button with no script of the page in between,
    // runs captureRegForm three times: for the click on the button, for the submit event and for
    // jQuery's submit, each with an event object of its own. The same post again within this time
    // is that same save, and is not sent.
    const repeatWindowMs = 2000
    let lastPost = {body: null, time: 0}

    /**
     * previousValues maps each changed field to the value it had when the form was set up.
     * Without initialFormData nothing is known, so it stays undefined and JSON.stringify drops the key.
     *
     * @param {FormData|URLSearchParams} formData
     * @param {FormData|null} initialFormData
     * @param {string[]} hiddenInputsNames
     * @returns {Promise<Response>|undefined} undefined when nothing is sent
     */
    const submitEvent = function (formData, initialFormData, hiddenInputsNames) {
        if (!requiredFields.every((field) => formData.has(field))) {
            return;
        }

        let hasChanges = !initialFormData;
        let previousValues = initialFormData ? {} : undefined;
        hiddenInputsNames = hiddenInputsNames || []
        if (initialFormData) {
            for (let [key, value] of formData.entries()) {
                if (initialFormData.get(key) !== value && !hiddenInputsNames.includes(key)) {
                    hasChanges = true;
                    // a field that was not in the form when it was set up had no value
                    let previousValue = initialFormData.has(key) ? initialFormData.get(key) : "";
                    if (previousValue !== value) {
                        previousValues[key] = previousValue;
                    }
                }
            }
        }

        let body = JSON.stringify({
            "hasChanges": hasChanges,
            "form": Object.fromEntries(formData.entries()),
            "previousValues": previousValues
        })
        let now = Date.now()
        if (body === lastPost.body && now - lastPost.time < repeatWindowMs) {
            return;
        }
        lastPost = {body: body, time: now}

        return fetch(eventEndpoint, {
            method: "POST",
            mode: "no-cors",
            headers: {
                "Content-Type": "application/json",
            },
            keepalive: true,
            credentials: "omit",
            cache: "no-cache",
            body: body,
        })
    }

    const submitEventPreConnect = function () {
        submitEventPreConnect.done = submitEventPreConnect.done || fetch(eventEndpoint, {
            method: "HEAD",
            mode: "no-cors",
            credentials: "omit",
            cache: "no-cache",
        });
    }

    const captureRegForm = function (e) {
        if (!e.realtimeCaptured && !e.defaultPrevented) {
            e.realtimeCaptured = true
            let form = captureRegForm.form
            for (let element of [e.target, e.target.form, this, this.form]) {
                if (element && element instanceof HTMLFormElement) {
                    form = element
                    break;
                }
            }

            let hiddenInputsNames = []
            form.querySelectorAll('[type=hidden]').forEach(function (hiddenInput) {
                hiddenInputsNames.push(hiddenInput.name)
            })

            submitEvent(new FormData(form), form[initialFromDataKey], hiddenInputsNames);
        }
    }

    /**
     * @param {ParentNode} node
     */
    const setupRegFormCapture = function (node) {
        let regForm = node.querySelector('#reg')
        if (regForm) {
            submitEventPreConnect();

            captureRegForm.form = regForm
            regForm.removeEventListener('submit', captureRegForm);
            regForm.addEventListener('submit', captureRegForm);

            regForm.querySelectorAll("[type=submit]").forEach(function (submitButton) {
                submitButton.removeEventListener('click', captureRegForm)
                submitButton.addEventListener('click', captureRegForm)
            })

            window.jQuery && window.jQuery(regForm).off('submit.capture', captureRegForm).on('submit.capture', captureRegForm)
            regForm[initialFromDataKey] instanceof FormData || (regForm[initialFromDataKey] = new FormData(regForm))
        }
    }

    const deleteLessonCapture = function (e) {
        e.defaultPrevented || submitEvent(new URLSearchParams(
            e.target.getAttribute('href').split('#')[0].split('?')[1]
        ))
    }

    /**
     * @param {ParentNode} node
     */
    const setupDeleteLessonCapture = function (node) {
        let deleteLink = node.querySelector('#delzn');
        if (deleteLink) {
            submitEventPreConnect();
            deleteLink.removeEventListener('click', deleteLessonCapture)
            deleteLink.addEventListener('click', deleteLessonCapture)
        }
    }

    const modalBodyObserver = new MutationObserver(function (mutationList) {
        for (let mutation of mutationList) {
            if (mutation.addedNodes.length) {
                setupDeleteLessonCapture(mutation.target);
                break;
            }
        }
    });

    const setupCapture = function () {
        let modalBody = document.querySelector('#m1 .modal-body');
        if (modalBody) {
            modalBodyObserver.disconnect();
            modalBodyObserver.observe(modalBody, {childList: true});
        }

        setupRegFormCapture(document)
    }

    const setupCaptureOnReady = function () {
        document.removeEventListener('DOMContentLoaded', setupCapture)
        document.addEventListener('DOMContentLoaded', setupCapture)
        window.addEventListener('pageshow', function (event) {
            event.persisted && setupCapture();
        });
        if (document.readyState === 'interactive' || document.readyState === 'complete') {
            setupCapture();
        }
    }

    let isScriptLoading = 0;
    const scriptOnLoad = function () {
        isScriptLoading--;
        isScriptLoading || setupCaptureOnReady();
    }

    const loadScript = function (src) {
        isScriptLoading++;

        let script = document.createElement('script')
        script.setAttribute('src', src);
        script.setAttribute('defer', 'defer')
        script.addEventListener('load', scriptOnLoad);
        script.addEventListener('error', scriptOnLoad);
        document.head.appendChild(script)
    }

    window.FormData && window.FormData.prototype.entries || loadScript('https://cdn.jsdelivr.net/npm/formdata-polyfill@4.0.10/formdata.min.js')
    window.URLSearchParams|| loadScript('https://cdn.jsdelivr.net/npm/@ungap/url-search-params/min.js');

    isScriptLoading || setupCaptureOnReady();
})()