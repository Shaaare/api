
# Create Lambda Function
## Configuration
- Choose a function name -> update doppler STRIPE_RESTRICTED_AWS_LAMBDA key
- Runtime -> Node.js 20.x
- Architecture x86_64

```bash
# To create the function
aws lambda create-function --function-name your-lambda-function-name --runtime nodejs20.x 

# To create and push the zip file at the same time
# Do not forget to build first 
aws lambda create-function --function-name your-lambda-function-name --runtime nodejs20.x --zip-file fileb://<Path-to-your-zip-file>

```

## Secrets
```bash
aws lambda update-function-configuration --function-name your-function-name --environment "Variables={STRIPE_RESTRICTED_API_KEY=VALUE1,FIXIE_URL=VALUE2}"

```

# Deploying Lambda Function

## Prerequirement
Node, Zip and AWS CLI must be installed.
- Node: [nodejs.org](https://nodejs.org/en/learn/getting-started/how-to-install-nodejs)
- Zip (linux): `sudo apt install zip`
- Install AWS CLI: [docs.aws.amazon.com](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html#getting-started-install-instructions)
- AWS configuration: `aws configure sso`

## Install Packages
```bash
npm i
```

## Create zip 
```bash
zip -r your-lambda-function.zip .
```

## Push code to lambda
```bash
aws lambda update-function-code --function-name your-lambda-function-name --zip-file fileb://path/to/your/package.zip
```



