-- Create trigger for user table [1/10]

CREATE OR REPLACE TRIGGER updated_at_update_trigger
BEFORE UPDATE ON public.user
FOR EACH ROW
EXECUTE FUNCTION updated_at_update_policy();

-- Create trigger for transaction table [2/10]

CREATE OR REPLACE TRIGGER updated_at_update_trigger
BEFORE UPDATE ON public.transaction
FOR EACH ROW
EXECUTE FUNCTION updated_at_update_policy();

-- Create trigger for post table [3/10]

CREATE OR REPLACE TRIGGER updated_at_update_trigger
BEFORE UPDATE ON public.post
FOR EACH ROW
EXECUTE FUNCTION updated_at_update_policy();

-- Create trigger for wallet table [4/10]

CREATE OR REPLACE TRIGGER updated_at_update_trigger
BEFORE UPDATE ON public.wallet
FOR EACH ROW
EXECUTE FUNCTION updated_at_update_policy();

-- Create trigger for kyc table [5/10]

CREATE OR REPLACE TRIGGER updated_at_update_trigger
BEFORE UPDATE ON public.kyc
FOR EACH ROW
EXECUTE FUNCTION updated_at_update_policy();

-- Create trigger for terms table [6/10]

CREATE OR REPLACE TRIGGER updated_at_update_trigger
BEFORE UPDATE ON public.terms
FOR EACH ROW
EXECUTE FUNCTION updated_at_update_policy();

-- Create trigger for pin table [7/10]

CREATE OR REPLACE TRIGGER updated_at_update_trigger
BEFORE UPDATE ON public.pin
FOR EACH ROW
EXECUTE FUNCTION updated_at_update_policy();

-- Create trigger for user_push_token table [8/10]

CREATE OR REPLACE TRIGGER updated_at_update_trigger
BEFORE UPDATE ON public.user_push_token
FOR EACH ROW
EXECUTE FUNCTION updated_at_update_policy();

-- Create trigger for disposable_email_domain table [9/10]

CREATE OR REPLACE TRIGGER updated_at_update_trigger
BEFORE UPDATE ON public.disposable_email_domain
FOR EACH ROW
EXECUTE FUNCTION updated_at_update_policy();

-- Create trigger for user_report table [10/10]

CREATE OR REPLACE TRIGGER updated_at_update_trigger
BEFORE UPDATE ON public.user_report
FOR EACH ROW
EXECUTE FUNCTION updated_at_update_policy();
