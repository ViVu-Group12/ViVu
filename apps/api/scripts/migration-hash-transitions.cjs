// Exact compatibility for the unpublished copied-SQL to generated-DDL transition.
// A different edit to either generated migration is never accepted by this mapping.
module.exports = [
  {
    tag: '0001_accounts',
    from: [
      'ac5cec90509305c391545611889211ec0809563a6e9baa9cd8a85d4e952a93e9',
      '3ba9ade9100979dd1ce6072443c2383da29dac28374a905ee6144dacf02107d9',
    ],
    to: '70a0f0a1b196bce3be2bba481eb1a75b868eab36e22d4703a72ec7d36d88b061',
  },
  {
    tag: '0002_email_first_signup',
    from: [
      '5d838cebb1d205c133f6272449ecbfe0ff37e4e226e73c2db6d48af29cd53cfe',
      '024f26cf0a181e16862022b1ebefc91aeca8286decddf9b96d8b152a5ff29a2c',
    ],
    to: '0ef6c6c7956c073d3b84afb2c36d47900670e0482ff3b4b25c303e47e376bbc4',
  },
];
