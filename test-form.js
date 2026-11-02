import puppeteer from 'puppeteer';

(async () => {
  console.log('Launching headless browser...');
  const browser = await puppeteer.launch({ 
    headless: true, 
    args: ['--no-sandbox', '--disable-setuid-sandbox'] 
  });
  const page = await browser.newPage();

  await page.setViewport({ width: 1280, height: 800 });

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

    await page.screenshot({ path: 'debug-initial.png' });
    console.log('Saved initial screenshot: debug-initial.png');

    const inputSelector = 'input[type="text"], input[type="email"], input';
    await page.waitForSelector(inputSelector, { timeout: 6000 });

    console.log('Typing test data into form...');
    await page.type(inputSelector, 'test-sovereign-user@rcs.local', { delay: 30 });

    await page.screenshot({ path: 'debug-filled.png' });

    const submitSelector = 'button[type="submit"], input[type="submit"], button';
    const submitButton = await page.$(submitSelector);

    if (submitButton) {
      console.log('Clicking form submit button...');
      await Promise.all([
        submitButton.click(),
        new Promise(resolve => setTimeout(resolve, 4000))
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
