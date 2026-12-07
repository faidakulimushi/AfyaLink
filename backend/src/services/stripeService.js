let stripeClient;

const getStripeClient = () => {
  if (!process.env.STRIPE_SECRET_KEY) {
    const error = new Error('Stripe card payments are not configured.');
    error.statusCode = 503;
    throw error;
  }
  if (!stripeClient) {
    const Stripe = require('stripe');
    stripeClient = new Stripe(process.env.STRIPE_SECRET_KEY);
  }
  return stripeClient;
};

const createDonationCheckout = async ({ donation, campaign, donor }) => {
  const stripe = getStripeClient();
  const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
  return stripe.checkout.sessions.create(
    {
      mode: 'payment',
      payment_method_types: ['card'],
      client_reference_id: donation.reference,
      customer_email: donor.email,
      line_items: [
        {
          price_data: {
            currency: 'kes',
            product_data: {
              name: campaign.consent?.campaignTitle
                ? campaign.title
                : 'Medical support campaign',
            },
            unit_amount: donation.amountKes * 100,
          },
          quantity: 1,
        },
      ],
      success_url: `${clientUrl}/fundraising/payment-result?reference=${encodeURIComponent(donation.reference)}`,
      cancel_url: `${clientUrl}/fundraising/${campaign._id}?payment=cancelled`,
      metadata: {
        donationId: donation._id.toString(),
        transactionReference: donation.reference,
      },
    },
    { idempotencyKey: donation.reference }
  );
};

const verifyWebhookEvent = (payload, signature) => {
  if (!process.env.STRIPE_WEBHOOK_SECRET) {
    const error = new Error('Stripe webhook verification is not configured.');
    error.statusCode = 503;
    throw error;
  }
  return getStripeClient().webhooks.constructEvent(
    payload,
    signature,
    process.env.STRIPE_WEBHOOK_SECRET
  );
};

module.exports = { getStripeClient, createDonationCheckout, verifyWebhookEvent };
