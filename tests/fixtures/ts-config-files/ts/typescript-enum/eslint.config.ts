enum Severity {
	Off = "off",
	Error = "error",
}

export default [
	{
		rules: {
			"no-undef": Severity.Error,
		},
	},
];
