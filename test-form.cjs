const puppeteer = require('puppeteer');

(async () => {
  console.log('Launching headless browser...');
  const browser = await puppeteer.launch({ 
    headless: true, 
    args: ['--no-sandbox', '--disable-setuid-sandbox'] 
  });
  const page = await browser.newPage();

  // Set viewport to desktop size
  await page.setViewport({ width: 1280, height: 800 });

  // Listen to browser console logs and network failures
  page.on('console', msg => {
    console.log(`[Browser Console] ${msg.type().toUpperCase}: ${msg.text()}`);
  });

  page.on('pageerror', err => {
    console.error(`[Page Error]: ${err.message}`);
  });

  page.on('requestfailed', req => {
    console.error(`[Request Failed]: ${req.url()} - ${req.failure() ? req.failure().errorText : 'Unknown'}`);
  });

  try {
    console.log('Navigating to https://web3-social-connect.web.app/ ...');
    await page.goto('https://web3-social-connect.web.app/', { waitUntil: 'networkidle2' });

    // Capture initial screenshot
    await page.screenshot({ path: 'debug-initial.png' });
    console.log('Saved initial screenshot: debug-initial.png');

    // Wait for form inputs to appear (adjust selector to match your form fields)
    console.log('Searching for form inputs...');
    const inputSelector = 'input[type="text"], input[type="email"], input';
    await page.waitForSelector(inputSelector, { timeout: 6000 });

    // Fill out the first input field it finds as a test
    console.log('Typing test data into form...');
    await page.type(inputSelector, 'test-sovereign-user@rcs.local', { delay: 30 });

    // Take screenshot after typing
    await page.screenshot({ path: 'debug-filled.png' });

    // Try to find and click a submit or action button
    const submitSelector = 'button[type="submit"], input[type="submit"], button';
    const submitButton = await page.$(submitSelector);

    if (submitButton) {
      console.log('Clicking form submit button...');
      await Promise.all([
        submitButton.click(),
        new Promise(resolve => setTimeout(resolve, 4000)) // wait 4s to observe network/console activity
      ]);

      await page.screenshot({ path: 'debug-after-submit.png' });
      console.log('Saved post-submission screenshot: debug-after-submit.png');
    } else {
      console.log('Could not locate a submit button with standard selectors.');
    }

  } catch (error) {
    console.error('Test script encountered an error:', error.message);
    await page.screenshot({ path: 'debug-error.png' });
  } finally {
    await browser.close();
    console.log('Browser closed. Test finished.');
  }
})();
